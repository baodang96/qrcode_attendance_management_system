import { useState, useEffect, useRef, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import chatService, { ConversationItem, MessageItem } from '../services/chatService';
import ChatMessageAttachments, { formatFileSize } from '../components/ChatMessageAttachments';
import api from '../services/api';

const MAX_FILES_PER_MESSAGE = 5;
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_PDF_SIZE_BYTES = 10 * 1024 * 1024;  // 10 MB
const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

interface PendingAttachment {
  id: string;
  file: File;
  kind: 'IMAGE' | 'PDF';
  previewUrl?: string;
}

function formatMessagePreviewText(msg: MessageItem): string {
  const text = msg.content?.trim();
  if (text) return text;
  const atts = msg.attachments || [];
  const imgCount = atts.filter((a) => a.type === 'IMAGE').length;
  const pdfCount = atts.filter((a) => a.type === 'PDF').length;
  if (imgCount > 0 && pdfCount > 0) return `[${imgCount} ảnh, ${pdfCount} PDF]`;
  if (imgCount === 1) return '[Hình ảnh]';
  if (imgCount > 1) return `[${imgCount} hình ảnh]`;
  if (pdfCount === 1) return `[PDF] ${atts.find((a) => a.type === 'PDF')?.fileName || 'tài liệu.pdf'}`;
  if (pdfCount > 1) return `[${pdfCount} tệp PDF]`;
  return '';
}

/**
 * Component trang Hệ thống Nhắn tin (ChatPage) phục vụ trao đổi trực tiếp giữa Sinh viên và Giảng viên.
 * Cách thức hoạt động:
 * - Xác định vai trò người dùng hiện tại (Giảng viên hoặc Sinh viên) thông qua AuthContext để hiển thị bố cục tương ứng
 *   (3 cột phân cấp Lớp học phần -> Sinh viên -> Khung chat đối với Giảng viên; 2 cột Hội thoại -> Khung chat đối với Sinh viên).
 * - Tự động tải danh sách học kỳ, danh sách lớp học phần, danh sách cuộc trò chuyện và thực hiện cơ chế polling 5 giây/lần để cập nhật tin nhắn mới.
 * - Hỗ trợ lọc hội thoại theo học kỳ, lớp học phần, từ khóa tìm kiếm; kiểm tra trạng thái học kỳ để khóa gửi tin nhắn (chế độ chỉ xem) khi học kỳ đã kết thúc, đồng thời cung cấp hộp thoại (modal) bắt đầu cuộc trò chuyện mới.
 * Tác giả: baodang96
 */
export default function ChatPage() {
  // Biến lấy thông tin đối tượng người dùng đang đăng nhập từ ngữ cảnh xác thực AuthContext
  const { user } = useAuth();
  // Biến lưu ID định danh dạng số của người dùng hiện tại để đối chiếu người gửi tin nhắn
  const currentUserId = user?.id ? Number(user.id) : 0;
  // Biến cờ kiểm tra xem người dùng đăng nhập hiện tại có vai trò là Giảng viên (LECTURER) hay không
  const isLecturer = user?.role === 'LECTURER';

  // Conversations & Messages State
  // State lưu danh sách toàn bộ các cuộc trò chuyện của người dùng hiện tại
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  // State lưu ID của cuộc trò chuyện đang được chọn để hiển thị nội dung tin nhắn chi tiết
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);
  // State lưu danh sách các tin nhắn thuộc cuộc trò chuyện đang được mở
  const [messages, setMessages] = useState<MessageItem[]>([]);
  // State lưu chuỗi từ khóa tìm kiếm hội thoại theo tên đối phương, mã số sinh viên hoặc tên/mã học phần
  const [searchQuery, setSearchQuery] = useState('');
  // State lưu nội dung văn bản tin nhắn mà người dùng đang nhập ở thanh chat
  const [inputContent, setInputContent] = useState('');
  // State cờ biểu thị trạng thái đang tải danh sách các cuộc trò chuyện từ máy chủ
  const [loadingConversations, setLoadingConversations] = useState(true);
  // State cờ biểu thị trạng thái đang tải lịch sử tin nhắn của cuộc trò chuyện đang chọn
  const [loadingMessages, setLoadingMessages] = useState(false);
  // State cờ biểu thị trạng thái đang gửi tin nhắn lên máy chủ nhằm ngăn gửi trùng lặp
  const [sending, setSending] = useState(false);
  // Danh sách tệp đính kèm (Ảnh / PDF) đang chờ gửi trong tin nhắn hiện tại (tối đa 5 tệp)
  const [pendingFiles, setPendingFiles] = useState<PendingAttachment[]>([]);
  // Tiến trình tải tệp lên server (0 - 100%)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  // Thông báo lỗi chọn tệp (vượt quá số lượng, dung lượng hoặc sai định dạng)
  const [fileError, setFileError] = useState<string | null>(null);
  // Ref cho input chọn tệp ẩn
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Ref theo dõi activeConversationId & pendingFiles để tránh race-condition khi đổi hội thoại và rò rỉ ObjectURL khi unmount
  const activeConvIdRef = useRef<number | null>(activeConversationId);
  const pendingFilesRef = useRef<PendingAttachment[]>(pendingFiles);

  useEffect(() => {
    activeConvIdRef.current = activeConversationId;
  }, [activeConversationId]);

  useEffect(() => {
    pendingFilesRef.current = pendingFiles;
  }, [pendingFiles]);

  useEffect(() => {
    return () => {
      pendingFilesRef.current.forEach((p) => {
        if (p.previewUrl) URL.revokeObjectURL(p.previewUrl);
      });
    };
  }, []);

  // Semesters Filter State
  // State lưu danh sách các học kỳ lấy từ hệ thống để phục vụ bộ lọc học kỳ
  const [semestersList, setSemestersList] = useState<any[]>([]);
  // State lưu tên học kỳ đang được chọn trên bộ lọc (mặc định 'ALL' là hiển thị tất cả học kỳ)
  const [selectedSemester, setSelectedSemester] = useState<string>('ALL');

  // Lecturer Hierarchical State: Level 1 (Classes), Level 2 (Students/Conversations in Class)
  // State lưu danh sách các lớp học phần do Giảng viên hiện tại phụ trách giảng dạy
  const [lecturerClasses, setLecturerClasses] = useState<any[]>([]);
  // State lưu ID của lớp học phần đang được Giảng viên chọn ở cột bên trái để lọc sinh viên tương ứng
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);

  // New Chat Modal State (For Student picking Lecturer OR Lecturer picking Student)
  // State cờ điều khiển trạng thái hiển thị hoặc ẩn hộp thoại (modal) tạo cuộc trò chuyện mới
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  // State lưu danh sách các lớp học phần đang hoạt động của Sinh viên để chọn Giảng viên bắt đầu trò chuyện
  const [activeCoursesList, setActiveCoursesList] = useState<any[]>([]);
  // State lưu danh sách sinh viên thuộc lớp học phần đang chọn để Giảng viên khởi tạo cuộc trò chuyện
  const [classStudentsList, setClassStudentsList] = useState<any[]>([]);
  // State cờ biểu thị trạng thái đang tải dữ liệu bên trong hộp thoại tạo cuộc trò chuyện mới
  const [loadingModalData, setLoadingModalData] = useState(false);

  // Ref tham chiếu tới phần tử đánh dấu cuối khung danh sách tin nhắn nhằm hỗ trợ tự động cuộn xuống cuối
  const messagesEndRef = useRef<HTMLDivElement>(null);

  /**
   * Effect chạy một lần khi khởi tạo trang để tải danh sách học kỳ và chọn mặc định học kỳ hiện tại.
   * Tác giả: baodang96
   */
  // Fetch Semesters
  useEffect(() => {
    /**
     * Hàm bất đồng bộ gọi API lấy danh sách các học kỳ từ máy chủ.
     * Cách thức hoạt động: Gửi yêu cầu GET tới '/semesters', lưu danh sách nhận được vào state `semestersList`,
     * sau đó tìm học kỳ có cờ `isCurrent` để tự động thiết lập làm giá trị bộ lọc `selectedSemester`.
     * Tác giả: baodang96
     */
    const fetchSemesters = async () => {
      try {
        // Biến lưu phản hồi trả về từ API lấy danh sách học kỳ
        const res = await api.get('/semesters');
        // Biến lưu mảng các học kỳ trích xuất từ dữ liệu phản hồi (hoặc mảng rỗng nếu không có)
        const list = res.data || [];
        setSemestersList(list);
        // Biến lưu đối tượng học kỳ đang diễn ra hiện tại (có thuộc tính isCurrent là true)
        const current = list.find((s: any) => s.isCurrent);
        if (current) {
          setSelectedSemester(current.name);
        }
      } catch (err) {
        console.error('Failed to load semesters:', err);
      }
    };
    fetchSemesters();
  }, []);

  /**
   * Effect theo dõi vai trò `isLecturer` để tự động tải danh sách lớp học phần nếu người dùng là Giảng viên.
   * Tác giả: baodang96
   */
  // Fetch Lecturer's Classes if user is LECTURER
  useEffect(() => {
    if (isLecturer) {
      /**
       * Hàm bất đồng bộ tải danh sách các nhóm lớp học phần của Giảng viên.
       * Cách thức hoạt động: Gọi API GET '/class-groups' và cập nhật dữ liệu trả về vào state `lecturerClasses`,
       * ghi log ra console nếu quá trình gọi API xảy ra lỗi.
       * Tác giả: baodang96
       */
      const fetchClasses = async () => {
        try {
          // Biến lưu phản hồi từ API lấy danh sách các lớp học phần của giảng viên
          const res = await api.get('/class-groups');
          setLecturerClasses(res.data || []);
        } catch (err) {
          console.error('Failed to load lecturer classes:', err);
        }
      };
      fetchClasses();
    }
  }, [isLecturer]);

  /**
   * Hàm bất đồng bộ tải danh sách tất cả cuộc trò chuyện của người dùng hiện tại.
   * Cách thức hoạt động: Gọi phương thức `chatService.getConversations()`, cập nhật kết quả vào state `conversations`,
   * bắt lỗi nếu thất bại và luôn đặt `loadingConversations` về `false` sau khi hoàn tất.
   * Tác giả: baodang96
   */
  // Load Conversations
  const fetchConversations = async () => {
    try {
      // Biến lưu mảng dữ liệu các cuộc trò chuyện trả về từ dịch vụ chatService
      const data = await chatService.getConversations();
      setConversations(data);
    } catch (err) {
      console.error('Failed to load conversations:', err);
    } finally {
      setLoadingConversations(false);
    }
  };

  /**
   * Effect tải danh sách hội thoại và thiết lập chu kỳ polling mỗi 5 giây để đồng bộ hội thoại cùng tin nhắn mới.
   * Tác giả: baodang96
   */
  useEffect(() => {
    fetchConversations();
    // Poll for new messages every 5 seconds
    // Biến lưu bộ định thời lặp lại mỗi 5 giây để làm mới danh sách hội thoại và tin nhắn của hội thoại đang mở
    const interval = setInterval(() => {
      fetchConversations();
      if (activeConversationId !== null) {
        const polledConvId = activeConversationId;
        chatService
          .getMessages(polledConvId)
          .then((data) => {
            if (activeConvIdRef.current !== polledConvId) return;
            setMessages((prev) => {
              const prevById = new Map(prev.map((m) => [m.id, m]));
              return data.map((incoming) => {
                const existing = prevById.get(incoming.id);
                if (existing && existing.attachments && existing.attachments.length > 0) {
                  // Giữ nguyên URL tệp đính kèm đã tải để tránh chớp ảnh và bỏ qua cache trình duyệt mỗi 5 giây
                  return { ...incoming, attachments: existing.attachments };
                }
                return incoming;
              });
            });
          })
          .catch(() => {});
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [activeConversationId]);

  /**
   * Hàm bất đồng bộ tải toàn bộ tin nhắn của một cuộc trò chuyện cụ thể và đánh dấu đã đọc.
   * Cách thức hoạt động:
   * - Nhận đầu vào `convId` là ID của cuộc trò chuyện cần xem.
   * - Bật trạng thái `loadingMessages`, gọi `chatService.getMessages(convId)` để lưu danh sách tin nhắn vào `messages`.
   * - Gọi `chatService.markAsRead(convId)` để đánh dấu đã đọc trên server và đặt lại `unreadCount = 0` trong state `conversations`.
   * - Đảm bảo tắt cờ `loadingMessages` trong khối `finally`.
   * Tác giả: baodang96
   */
  // Load Messages for active conversation
  const fetchMessages = async (convId: number) => {
    try {
      setLoadingMessages(true);
      // Biến lưu danh sách các tin nhắn chi tiết của cuộc trò chuyện được trả về từ API
      const data = await chatService.getMessages(convId);
      setMessages(data);
      await chatService.markAsRead(convId);
      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c))
      );
    } catch (err) {
      console.error('Failed to load messages:', err);
    } finally {
      setLoadingMessages(false);
    }
  };

  /**
   * Effect lắng nghe sự thay đổi của `activeConversationId` để tải tin nhắn mới hoặc làm rỗng khung chat khi bỏ chọn.
   * Tác giả: baodang96
   */
  useEffect(() => {
    if (activeConversationId !== null) {
      fetchMessages(activeConversationId);
    } else {
      setMessages([]);
    }
  }, [activeConversationId]);

  /**
   * Effect tự động cuộn khung chat xuống tin nhắn cuối cùng mỗi khi danh sách `messages` được cập nhật.
   * Tác giả: baodang96
   */
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  /**
   * Biến ghi nhớ (useMemo) lưu thông tin đối tượng cuộc trò chuyện đang được người dùng mở.
   * Cách thức hoạt động: Tìm kiếm phần tử trong `conversations` có `id` trùng khớp với `activeConversationId`, trả về `null` nếu chưa chọn.
   * Tác giả: baodang96
   */
  // Determine active conversation and whether it is read-only
  const activeConv = useMemo(() => {
    if (activeConversationId === null) return null;
    return conversations.find((c) => c.id === activeConversationId);
  }, [conversations, activeConversationId]);

  /**
   * Biến ghi nhớ (useMemo) kiểm tra xem học kỳ của cuộc trò chuyện đang mở còn hiệu lực hoạt động hay không.
   * Cách thức hoạt động: Trả về `true` nếu chưa chọn hội thoại hoặc `activeConv.isSemesterActive` khác `false`; trả về `false` nếu học kỳ đã kết thúc.
   * Tác giả: baodang96
   */
  const isCurrentSemesterActive = useMemo(() => {
    if (!activeConv) return true;
    return activeConv.isSemesterActive !== false;
  }, [activeConv]);

  /**
   * Biến ghi nhớ (useMemo) lưu danh sách các cuộc trò chuyện sau khi áp dụng đồng thời các điều kiện lọc.
   * Cách thức hoạt động: Duyệt mảng `conversations` và lọc theo tên học kỳ (`selectedSemester`), lớp học phần đang chọn của giảng viên (`selectedClassId`),
   * và từ khóa tìm kiếm (`searchQuery`) khớp với tên đối phương, tên/mã môn học hoặc mã số sinh viên.
   * Tác giả: baodang96
   */
  // Filter conversations by selected semester & search query
  const filteredConversations = useMemo(() => {
    return conversations.filter((c) => {
      // Semester filter
      if (selectedSemester !== 'ALL') {
        if (c.semesterName && c.semesterName !== selectedSemester) {
          return false;
        }
      }
      // Lecturer class filter
      if (isLecturer && selectedClassId) {
        if (c.courseId !== selectedClassId) {
          return false;
        }
      }
      // Search text filter
      if (searchQuery.trim()) {
        // Biến lưu chuỗi từ khóa tìm kiếm đã chuyển sang chữ thường để so sánh không phân biệt hoa thường
        const q = searchQuery.toLowerCase();
        // Biến kiểm tra tên người đối thoại có chứa từ khóa tìm kiếm hay không
        const matchPartner = c.partnerName?.toLowerCase().includes(q);
        // Biến kiểm tra tên học phần hoặc mã học phần có chứa từ khóa tìm kiếm hay không
        const matchCourse = c.courseName?.toLowerCase().includes(q) || c.courseCode?.toLowerCase().includes(q);
        // Biến kiểm tra mã số sinh viên của đối phương có chứa từ khóa tìm kiếm hay không
        const matchStudentCode = c.partnerStudentCode?.toLowerCase().includes(q);
        if (!matchPartner && !matchCourse && !matchStudentCode) return false;
      }
      return true;
    });
  }, [conversations, selectedSemester, selectedClassId, searchQuery, isLecturer]);

  /**
   * Biến ghi nhớ (useMemo) lưu danh sách lớp học phần của Giảng viên đã được lọc theo học kỳ đang chọn.
   * Cách thức hoạt động: Trả về mảng rỗng nếu không phải Giảng viên; ngược lại lọc `lecturerClasses` theo `selectedSemester`.
   * Tác giả: baodang96
   */
  // Lecturer filtered classes by semester
  const filteredLecturerClasses = useMemo(() => {
    if (!isLecturer) return [];
    return lecturerClasses.filter((c) => {
      if (selectedSemester !== 'ALL') {
        // Biến lưu tên học kỳ của lớp học phần lấy từ trường semester hoặc semesterName
        const sName = c.semester || c.semesterName;
        if (sName && sName !== selectedSemester) return false;
      }
      return true;
    });
  }, [lecturerClasses, selectedSemester, isLecturer]);

  /**
   * Effect tự động chọn lớp học phần đầu tiên trong danh sách cho Giảng viên nếu hiện chưa có lớp nào được chọn.
   * Tác giả: baodang96
   */
  // Auto select first class for lecturer if none selected
  useEffect(() => {
    if (isLecturer && filteredLecturerClasses.length > 0 && !selectedClassId) {
      setSelectedClassId(filteredLecturerClasses[0].id || filteredLecturerClasses[0].classGroupId);
    }
  }, [isLecturer, filteredLecturerClasses, selectedClassId]);

  /**
   * Hàm xử lý sự kiện gửi tin nhắn mới trong cuộc trò chuyện đang mở.
   * Cách thức hoạt động:
   * - Nhận sự kiện form `e` (nếu có) và ngăn hành vi reload trang mặc định.
   * - Kiểm tra nội dung hợp lệ, hội thoại đang chọn, trạng thái không đang gửi và học kỳ còn hoạt động (`isCurrentSemesterActive`).
   * - Xóa tạm ô nhập liệu, bật cờ `sending`, gọi API `chatService.sendMessage` để lưu tin nhắn mới lên server.
   * - Cập nhật tin nhắn vừa gửi vào danh sách `messages` và cập nhật nội dung/thời gian tin nhắn cuối trong `conversations`.
   * - Nếu xảy ra lỗi thì thông báo cho người dùng và khôi phục lại nội dung văn bản vào ô nhập liệu.
   * Tác giả: baodang96
   */
  // Dọn dẹp preview URL khi đổi cuộc hội thoại
  useEffect(() => {
    setPendingFiles((prev) => {
      prev.forEach((p) => {
        if (p.previewUrl) URL.revokeObjectURL(p.previewUrl);
      });
      return [];
    });
    setFileError(null);
    setUploadProgress(null);
  }, [activeConversationId]);

  const handleSelectFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (selected.length === 0) return;

    setFileError(null);
    const errors: string[] = [];
    const accepted: PendingAttachment[] = [];
    let remainingSlots = MAX_FILES_PER_MESSAGE - pendingFiles.length;

    if (remainingSlots <= 0) {
      setFileError(`Mỗi tin nhắn chỉ được gửi tối đa ${MAX_FILES_PER_MESSAGE} tệp.`);
      return;
    }

    for (const file of selected) {
      if (remainingSlots <= 0) {
        errors.push(`Chỉ chọn được tối đa ${MAX_FILES_PER_MESSAGE} tệp trong một tin nhắn.`);
        break;
      }

      const lowerName = file.name.toLowerCase();
      const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
      const isImage =
        ALLOWED_IMAGE_MIME.has(file.type) ||
        /\.(jpe?g|png|webp)$/.test(lowerName);

      if (!isPdf && !isImage) {
        errors.push(`"${file.name}": chỉ hỗ trợ ảnh (JPG, PNG, WebP) và tệp PDF.`);
        continue;
      }
      if (isImage && file.size > MAX_IMAGE_SIZE_BYTES) {
        errors.push(`Ảnh "${file.name}" vượt quá giới hạn 5 MB.`);
        continue;
      }
      if (isPdf && file.size > MAX_PDF_SIZE_BYTES) {
        errors.push(`Tệp PDF "${file.name}" vượt quá giới hạn 10 MB.`);
        continue;
      }

      accepted.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        kind: isPdf ? 'PDF' : 'IMAGE',
        previewUrl: isImage ? URL.createObjectURL(file) : undefined,
      });
      remainingSlots--;
    }

    if (accepted.length > 0) {
      setPendingFiles((prev) => [...prev, ...accepted]);
    }
    if (errors.length > 0) {
      setFileError(errors.join(' '));
    }
  };

  const handleRemovePendingFile = (id: string) => {
    setPendingFiles((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((p) => p.id !== id);
    });
    setFileError(null);
  };

  // Send message
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    // Biến lưu nội dung tin nhắn sau khi đã cắt bỏ khoảng trắng thừa ở hai đầu
    const text = inputContent.trim();
    const hasFiles = pendingFiles.length > 0;
    if ((!text && !hasFiles) || activeConversationId === null || sending) return;

    if (!isCurrentSemesterActive) {
      alert('Học kỳ của lớp học phần này đã kết thúc. Cuộc trò chuyện đang ở chế độ chỉ xem, không thể gửi tin nhắn mới.');
      return;
    }

    const targetConvId = activeConversationId;
    const filesToSend = pendingFiles.map((p) => p.file);
    const pendingSnapshot = [...pendingFiles];
    setInputContent('');
    setSending(true);
    setFileError(null);
    if (hasFiles) {
      setUploadProgress(0);
    }

    try {
      const newMsg = hasFiles
        ? await chatService.sendMessageWithAttachments(
            { conversationId: targetConvId, content: text },
            filesToSend,
            (pct) => setUploadProgress(pct)
          )
        : await chatService.sendMessage({
            conversationId: targetConvId,
            content: text,
          });

      if (activeConvIdRef.current === targetConvId) {
        setMessages((prev) => (prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg]));
      }
      const previewText = formatMessagePreviewText(newMsg);
      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetConvId
            ? { ...c, lastMessage: previewText, lastMessageTime: newMsg.createdAt || new Date().toISOString() }
            : c
        )
      );
      if (hasFiles) {
        pendingSnapshot.forEach((p) => {
          if (p.previewUrl) URL.revokeObjectURL(p.previewUrl);
        });
        setPendingFiles([]);
      }
    } catch (err: any) {
      console.error('Failed to send message:', err);
      const errMsg = err.response?.data?.message || err.message || 'Không thể gửi tin nhắn. Vui lòng thử lại!';
      alert(errMsg);
      setInputContent(text);
    } finally {
      setSending(false);
      setUploadProgress(null);
    }
  };

  /**
   * Hàm xử lý mở hộp thoại (modal) tạo cuộc trò chuyện mới và tải dữ liệu danh sách đối tượng nhắn tin tương ứng.
   * Cách thức hoạt động:
   * - Bật modal (`showNewChatModal = true`) và cờ tải dữ liệu (`loadingModalData = true`).
   * - Nếu người dùng là Giảng viên: kiểm tra bắt buộc đã chọn lớp học phần (`selectedClassId`), sau đó gọi API lấy danh sách sinh viên của lớp đó lưu vào `classStudentsList`.
   * - Nếu người dùng là Sinh viên: gọi API lấy danh sách lớp học phần, lọc các lớp đang hoạt động (`isActive !== false`) và chuẩn hóa thông tin khóa học/giảng viên lưu vào `activeCoursesList`.
   * - Tắt cờ `loadingModalData` sau khi hoàn thành.
   * Tác giả: baodang96
   */
  // Open modal to start new chat
  const handleOpenNewChat = async () => {
    setShowNewChatModal(true);
    setLoadingModalData(true);

    try {
      if (isLecturer) {
        // Lecturer wants to message a student from currently selected class
        if (!selectedClassId) {
          alert('Vui lòng chọn một Lớp học phần trước');
          setShowNewChatModal(false);
          return;
        }
        // Biến lưu phản hồi API lấy danh sách sinh viên thuộc lớp học phần đang được chọn
        const res = await api.get(`/class-groups/${selectedClassId}/students`);
        setClassStudentsList(res.data || []);
      } else {
        // Student wants to message Lecturer of an active class
        // Biến lưu phản hồi API lấy danh sách các lớp học phần mà sinh viên tham gia
        const res = await api.get('/class-groups');
        // Biến lưu mảng dữ liệu thô danh sách các lớp học phần từ phản hồi API
        const rawList = res.data || [];
        // Chỉ hiển thị các lớp thuộc học kỳ đang hoạt động
        // Biến lưu danh sách các lớp học phần đang hoạt động đã được chuẩn hóa thông tin để hiển thị trong modal
        const activeList = rawList
          .filter((c: any) => c.isActive !== false)
          .map((c: any) => ({
            courseId: c.id || c.classGroupId,
            courseName: c.courseName || c.name,
            courseCode: c.courseCode || c.code,
            partnerName: c.lecturerName || 'Chưa phân công Giảng viên',
            partnerId: c.lecturerId,
          }));
        setActiveCoursesList(activeList);
      }
    } catch (err) {
      console.error('Failed to load new chat data:', err);
    } finally {
      setLoadingModalData(false);
    }
  };

  /**
   * Hàm bắt đầu hoặc mở lại cuộc trò chuyện với một đối tác (Giảng viên hoặc Sinh viên) trong phạm vi một lớp học phần.
   * Cách thức hoạt động:
   * - Nhận tham số `courseId` (ID lớp học phần) và `targetUserId` (ID người dùng đối phương).
   * - Kiểm tra nếu không có `targetUserId` thì cảnh báo lỗi và kết thúc.
   * - Đóng modal tạo chat mới, gọi API `chatService.getOrCreateConversation` để lấy cuộc trò chuyện sẵn có hoặc tạo mới,
   *   sau đó làm mới danh sách hội thoại và chuyển sang mở cuộc trò chuyện vừa nhận được.
   * Tác giả: baodang96
   */
  // Start chat with partner
  const startChat = async (courseId: number, targetUserId?: number) => {
    if (!targetUserId) {
      alert('Không tìm thấy thông tin đối phương để nhắn tin');
      return;
    }
    try {
      setShowNewChatModal(false);
      // Biến lưu phản hồi từ API khởi tạo hoặc truy xuất cuộc trò chuyện (chứa conversationId)
      const res = await chatService.getOrCreateConversation(courseId, targetUserId);
      await fetchConversations();
      setActiveConversationId(res.conversationId);
    } catch (err: any) {
      alert(err.response?.data?.message || err.message || 'Không thể tạo cuộc trò chuyện');
    }
  };

  // Biến lưu thông tin chi tiết của lớp học phần đang được Giảng viên chọn để hiển thị tên/mã lớp trên tiêu đề cột hội thoại
  const selectedClassObj = lecturerClasses.find(
    (c) => (c.id || c.classGroupId) === selectedClassId
  );

  // Bộ lọc học kỳ dùng chung (đặt dưới "Lớp học phần" cho Giảng viên và dưới "Hội thoại" cho Sinh viên)
  const semesterFilterControl = (
    <div className="flex items-center gap-1.5">
      <select
        value={selectedSemester}
        onChange={(e) => {
          setSelectedSemester(e.target.value);
          setActiveConversationId(null);
        }}
        className="w-full px-3 py-1.5 text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:border-[#0055c9] outline-none transition-all cursor-pointer shadow-sm text-[#022448]"
      >
        <option value="ALL">Tất cả học kỳ</option>
        {semestersList.map((s) => (
          <option key={s.id} value={s.name}>
            {s.name} {s.isCurrent ? ' [Hiện tại]' : ''}
          </option>
        ))}
      </select>
      {isCurrentSemesterActive && selectedSemester !== 'ALL' && (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 whitespace-nowrap shrink-0">
          Hiện tại
        </span>
      )}
    </div>
  );

  return (
    <div className="max-w-[1520px] mx-auto px-4 sm:px-6 py-6">
      {/* Top Bar: Title */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4 bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm">
        <div>
          <h1 className="text-xl font-black text-[#022448] flex items-center gap-2">
            <svg className="w-6 h-6 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            <span>Hệ thống Nhắn tin {isLecturer ? '(Giảng viên)' : '(Sinh viên)'}</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Trao đổi thông tin học phần trực tiếp giữa Sinh viên và Giảng viên
          </p>
        </div>
      </div>

      {/* Main Container Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm flex h-[calc(100vh-185px)] min-h-[640px] overflow-hidden">
        
        {/* TẦNG 1: Danh sách Lớp Học Phần (Dành riêng cho Giảng viên) */}
        {isLecturer && (
          <div className="w-64 border-r border-slate-100 flex flex-col shrink-0 bg-slate-50/50">
            <div className="p-3.5 border-b border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Lớp học phần</h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-[#0055c9]">
                  {filteredLecturerClasses.length} lớp
                </span>
              </div>
              {semesterFilterControl}
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-2 space-y-1">
              {filteredLecturerClasses.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  Không có lớp học phần nào trong học kỳ này
                </div>
              ) : (
                filteredLecturerClasses.map((c) => {
                  // Biến lưu ID định danh của lớp học phần hiện tại trong danh sách
                  const cId = c.id || c.classGroupId;
                  // Biến cờ kiểm tra xem lớp học phần này có đang được Giảng viên chọn hay không
                  const isSelected = selectedClassId === cId;
                  // Biến đếm tổng số cuộc trò chuyện thuộc về lớp học phần này
                  const countInClass = conversations.filter((cv) => cv.courseId === cId).length;

                  return (
                    <div
                      key={cId}
                      onClick={() => {
                        // Chọn lớp học phần để lọc hội thoại sinh viên và đóng khung chat đang mở (Tác giả: baodang96)
                        setSelectedClassId(cId);
                        setActiveConversationId(null);
                      }}
                      className={`p-3 rounded-xl cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-[#0055c9] text-white shadow-sm'
                          : 'hover:bg-white text-slate-700 border border-transparent hover:border-slate-200'
                      }`}
                    >
                      <p className={`text-xs font-bold truncate ${isSelected ? 'text-white' : 'text-[#022448]'}`}>
                        {c.code || c.courseCode} — {c.name || c.courseName}
                      </p>
                      <div className="flex items-center justify-between mt-1.5">
                        <span className={`text-[10px] font-semibold ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>
                          {c.semester || 'HK2-2026'}
                        </span>
                        {countInClass > 0 && (
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                              isSelected ? 'bg-white text-[#0055c9]' : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {countInClass} hội thoại
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* TẦNG 2: Danh sách Cuộc Trò Chuyện */}
        <div className="w-80 lg:w-96 border-r border-slate-100 flex flex-col shrink-0">
          {/* Header */}
          <div className="p-3.5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-black text-[#022448]">
                {isLecturer ? 'Sinh viên' : 'Hội thoại'}
              </h2>
              {isLecturer && selectedClassObj && (
                <p className="text-[10px] font-bold text-[#0055c9] truncate max-w-[200px]">
                  {selectedClassObj.code || selectedClassObj.courseCode} — {selectedClassObj.name}
                </p>
              )}
            </div>

            {/* Start new chat button */}
            <button
              onClick={handleOpenNewChat}
              className="p-2 rounded-xl bg-[#eff4ff] text-[#0055c9] hover:bg-[#0055c9] hover:text-white transition-all shadow-sm flex items-center gap-1"
              title={isLecturer ? 'Nhắn cho sinh viên trong lớp' : 'Nhắn tin với Giảng viên'}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              <span className="text-[11px] font-bold hidden sm:inline">
                {isLecturer ? 'Thêm SV' : 'Tin mới'}
              </span>
            </button>
          </div>

          {/* Semester Filter (Dành cho Sinh viên: đặt bên dưới "Hội thoại") */}
          {!isLecturer && (
            <div className="px-3.5 pt-2.5 pb-1">
              {semesterFilterControl}
            </div>
          )}

          {/* Search bar */}
          <div className="px-3.5 py-2 border-b border-slate-100">
            <div className="relative">
              <input
                type="text"
                placeholder={isLecturer ? 'Tìm tên, mã số SV...' : 'Tìm giảng viên, môn học...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#0055c9] focus:ring-1 focus:ring-[#0055c9] outline-none transition-all"
              />
              <svg className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>

          {/* Conversations List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-50">
            {loadingConversations ? (
              <div className="p-8 text-center text-xs text-slate-400">Đang tải cuộc trò chuyện...</div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-xs text-slate-400">Chưa có cuộc trò chuyện nào</p>
                <button
                  onClick={handleOpenNewChat}
                  className="mt-3 px-3.5 py-1.5 rounded-xl bg-[#0055c9] text-white text-xs font-bold shadow-sm"
                >
                  {isLecturer ? 'Chọn SV để nhắn tin' : 'Bắt đầu nhắn tin'}
                </button>
              </div>
            ) : (
              filteredConversations.map((item) => {
                // Biến cờ xác định xem cuộc trò chuyện này có đang được chọn hiển thị hay không
                const isSelected = item.id === activeConversationId;
                // Biến cờ xác định xem học kỳ của cuộc trò chuyện này đã kết thúc hay chưa
                const isEnded = item.isSemesterActive === false;

                return (
                  <div
                    key={item.id}
                    onClick={() => setActiveConversationId(item.id)}
                    className={`p-3 flex items-start gap-3 cursor-pointer transition-colors ${
                      isSelected ? 'bg-blue-50/70 border-l-4 border-l-[#0055c9]' : 'hover:bg-slate-50'
                    }`}
                  >
                    {/* Avatar */}
                    <div className="w-9 h-9 rounded-full bg-[#022448] text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-sm">
                      {item.partnerName ? item.partnerName.charAt(0).toUpperCase() : 'U'}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <h4 className="text-xs font-bold text-[#022448] truncate">
                          {item.partnerName} {item.partnerStudentCode ? `(${item.partnerStudentCode})` : ''}
                        </h4>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {item.lastMessageTime ? new Date(item.lastMessageTime).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : ''}
                        </span>
                      </div>

                      {/* Course and Semester Tag */}
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-[10px] font-semibold text-[#0055c9] truncate">
                          {item.courseCode}
                        </span>
                        {item.semesterName && (
                          <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${
                            isEnded ? 'bg-slate-100 text-slate-500' : 'bg-emerald-50 text-emerald-700'
                          }`}>
                            {item.semesterName}
                          </span>
                        )}
                      </div>

                      {/* Last message & unread badge */}
                      <div className="flex items-center justify-between">
                        <p className={`text-xs truncate ${item.unreadCount > 0 ? 'font-bold text-slate-900' : 'text-slate-500'}`}>
                          {item.lastMessage || 'Chưa có tin nhắn'}
                        </p>
                        {item.unreadCount > 0 && (
                          <span className="bg-[#0055c9] text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full min-w-[18px] text-center ml-2">
                            {item.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* TẦNG 3: Khung Chat Chi Tiết */}
        <div className="flex-1 flex flex-col bg-slate-50/40">
          {activeConv ? (
            <>
              {/* Chat Header */}
              <div className="p-3.5 bg-white border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#0055c9] text-white flex items-center justify-center font-bold text-sm shadow-sm">
                    {activeConv.partnerName ? activeConv.partnerName.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-[#022448]">
                        {activeConv.partnerName} {activeConv.partnerStudentCode ? `(${activeConv.partnerStudentCode})` : ''}
                      </h3>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#eff4ff] text-[#0055c9]">
                        {activeConv.partnerRole === 'LECTURER' ? 'Giảng viên' : 'Sinh viên'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {activeConv.courseCode} — {activeConv.courseName}
                      {activeConv.semesterName ? ` • ${activeConv.semesterName}` : ''}
                    </p>
                  </div>
                </div>

                {/* Status Badge */}
                {!isCurrentSemesterActive && (
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1">
                    <span>🔒 Học kỳ đã kết thúc</span>
                  </span>
                )}
              </div>

              {/* Read-Only Notice Banner if semester is ended */}
              {!isCurrentSemesterActive && (
                <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs font-bold text-amber-800 flex items-center justify-center gap-2">
                  <svg className="w-4 h-4 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  <span>Học kỳ này đã kết thúc. Cuộc trò chuyện ở chế độ chỉ xem, không thể gửi tin nhắn mới.</span>
                </div>
              )}

              {/* Messages Scroll Area */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {loadingMessages ? (
                  <div className="text-center py-20 text-xs text-slate-400">Đang tải tin nhắn...</div>
                ) : messages.length === 0 ? (
                  <div className="text-center py-20 text-xs text-slate-400">
                    Bắt đầu cuộc trò chuyện bằng cách nhập tin nhắn bên dưới 👇
                  </div>
                ) : (
                  messages.map((msg) => {
                    // Biến cờ xác định tin nhắn này có phải do chính người dùng hiện tại gửi hay không
                    const isMe = msg.senderId === currentUserId;
                    // Biến lưu chuỗi giờ:phút hiển thị thời điểm gửi tin nhắn theo định dạng tiếng Việt
                    const timeStr = msg.createdAt
                      ? new Date(msg.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
                      : '';
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[70%] px-4 py-2.5 rounded-2xl shadow-sm text-sm ${
                            isMe
                              ? 'bg-[#0055c9] text-white rounded-br-none'
                              : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none'
                          }`}
                        >
                          {!isMe && (
                            <p className="text-[10px] font-bold text-[#0055c9] mb-1">{msg.senderName}</p>
                          )}
                          {msg.attachments && msg.attachments.length > 0 && (
                            <ChatMessageAttachments attachments={msg.attachments} />
                          )}
                          {msg.content && msg.content.trim().length > 0 && (
                            <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                          )}
                          <p className={`text-[10px] mt-1 text-right ${isMe ? 'text-blue-100' : 'text-slate-400'}`}>
                            {timeStr}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Thanh xem trước tệp đính kèm & thông báo lỗi */}
              {(pendingFiles.length > 0 || fileError || uploadProgress !== null) && (
                <div className="px-3 pt-2.5 pb-1.5 bg-slate-50 border-t border-slate-200 space-y-2">
                  {fileError && (
                    <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5 flex items-center justify-between">
                      <span>{fileError}</span>
                      <button
                        type="button"
                        onClick={() => setFileError(null)}
                        className="text-red-400 hover:text-red-600 font-bold ml-2"
                      >
                        ✕
                      </button>
                    </div>
                  )}

                  {pendingFiles.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {pendingFiles.map((item) => (
                        <div
                          key={item.id}
                          className="relative group flex items-center gap-2 bg-white border border-slate-200 rounded-xl p-1.5 pr-7 shadow-sm max-w-[220px]"
                        >
                          {item.kind === 'IMAGE' && item.previewUrl ? (
                            <img
                              src={item.previewUrl}
                              alt={item.file.name}
                              className="w-10 h-10 rounded-lg object-cover shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#ff5f52] to-[#e11d48] flex items-center justify-center shrink-0">
                              <span className="text-[10px] font-extrabold text-white">PDF</span>
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-800 truncate" title={item.file.name}>
                              {item.file.name}
                            </p>
                            <p className="text-[10px] text-slate-400">{formatFileSize(item.file.size)}</p>
                          </div>
                          <button
                            type="button"
                            disabled={sending}
                            onClick={() => handleRemovePendingFile(item.id)}
                            title="Gỡ tệp"
                            className="absolute top-1 right-1 w-5 h-5 rounded-full bg-slate-100 hover:bg-red-100 text-slate-500 hover:text-red-600 flex items-center justify-center text-[10px] font-bold"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {uploadProgress !== null && (
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#0055c9] transition-all duration-150"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-semibold text-[#0055c9] w-10 text-right">
                        {uploadProgress}%
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Chat Input Bar */}
              <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-slate-200 flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handleSelectFiles}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={!isCurrentSemesterActive || sending || pendingFiles.length >= MAX_FILES_PER_MESSAGE}
                  onClick={() => fileInputRef.current?.click()}
                  title={
                    pendingFiles.length >= MAX_FILES_PER_MESSAGE
                      ? `Đã đạt tối đa ${MAX_FILES_PER_MESSAGE} tệp`
                      : 'Đính kèm ảnh (≤ 5MB) hoặc PDF (≤ 10MB), tối đa 5 tệp'
                  }
                  className="w-10 h-10 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 hover:text-[#0055c9] disabled:opacity-40 disabled:cursor-not-allowed text-slate-600 flex items-center justify-center shrink-0 transition-colors relative"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
                    />
                  </svg>
                  {pendingFiles.length > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#0055c9] text-white text-[10px] font-bold flex items-center justify-center">
                      {pendingFiles.length}
                    </span>
                  )}
                </button>
                <input
                  type="text"
                  placeholder={
                    isCurrentSemesterActive
                      ? pendingFiles.length > 0
                        ? 'Thêm ghi chú cho tệp đính kèm... (tùy chọn)'
                        : 'Nhập tin nhắn... (Nhấn Enter để gửi)'
                      : 'Học kỳ đã kết thúc (Chế độ chỉ xem)'
                  }
                  disabled={!isCurrentSemesterActive || sending}
                  value={inputContent}
                  onChange={(e) => setInputContent(e.target.value)}
                  className="flex-1 px-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-[#0055c9] focus:ring-1 focus:ring-[#0055c9] outline-none disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                />
                <button
                  type="submit"
                  disabled={!isCurrentSemesterActive || (!inputContent.trim() && pendingFiles.length === 0) || sending}
                  className="px-5 py-2.5 rounded-xl bg-[#0055c9] hover:bg-[#0044a5] disabled:bg-slate-200 disabled:cursor-not-allowed text-white font-bold text-xs shadow-md transition-all flex items-center gap-1.5"
                >
                  <span>{sending ? 'Đang gửi...' : 'Gửi'}</span>
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
              <svg className="w-16 h-16 text-slate-300 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              <h3 className="text-base font-bold text-slate-700">Chọn cuộc trò chuyện</h3>
              <p className="text-xs text-slate-400 max-w-sm mt-1">
                {isLecturer
                  ? 'Chọn lớp học phần ở cột trái, sau đó chọn sinh viên để trao đổi.'
                  : 'Chọn một hội thoại từ danh sách bên trái hoặc nhấn nút "Tin mới" để bắt đầu trao đổi với Giảng viên.'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* MODAL: Tạo cuộc trò chuyện mới */}
      {showNewChatModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="font-extrabold text-[#022448] text-base">
                {isLecturer ? 'Chọn Sinh viên trong lớp để nhắn tin' : 'Chọn Giảng viên để nhắn tin (Học kỳ hiện tại)'}
              </h3>
              <button onClick={() => setShowNewChatModal(false)} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>

            {loadingModalData ? (
              <div className="py-12 text-center text-xs text-slate-400">Đang tải danh sách...</div>
            ) : isLecturer ? (
              // Lecturer Modal Content: List of students in selected class
              classStudentsList.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Lớp học phần này chưa có sinh viên ghi danh
                </div>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {classStudentsList.map((stu) => (
                    <div
                      key={stu.id}
                      onClick={() => startChat(Number(selectedClassId), Number(stu.id))}
                      className="p-3 rounded-xl border border-slate-200 hover:border-[#0055c9] hover:bg-blue-50/40 cursor-pointer transition-all flex items-center justify-between"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-800">{stu.name}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          MSSV: <span className="font-semibold text-[#0055c9]">{stu.studentId}</span> • {stu.email}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-[#0055c9]">Nhắn tin →</span>
                    </div>
                  ))}
                </div>
              )
            ) : (
              // Student Modal Content: Active courses only
              activeCoursesList.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Không tìm thấy lớp học phần nào đang hoạt động trong học kỳ hiện tại
                </div>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {activeCoursesList.map((item, index) => (
                    <div
                      key={index}
                      onClick={() => startChat(item.courseId, item.partnerId)}
                      className="p-3.5 rounded-xl border border-slate-200 hover:border-[#0055c9] hover:bg-blue-50/40 cursor-pointer transition-all flex items-center justify-between"
                    >
                      <div>
                        <p className="text-xs font-bold text-[#0055c9]">{item.courseCode} — {item.courseName}</p>
                        <p className="text-sm font-bold text-slate-800 mt-0.5">{item.partnerName}</p>
                      </div>
                      <span className="text-xs font-bold text-[#0055c9]">Nhắn tin →</span>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
