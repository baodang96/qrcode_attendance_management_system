package com.example.attendance.exception;

import java.util.Collections;
import java.util.List;

/**
 * Ngoại lệ kiểm tra tính hợp lệ cho thao tác tạo hàng loạt lớp học phần.
 * Chứa danh sách lỗi chi tiết theo từng chỉ số hàng (0-based) để frontend đánh dấu đúng hàng cần sửa
 * và đảm bảo Spring @Transactional thực hiện rollback toàn bộ lô khi có lỗi.
 */
public class BulkClassValidationException extends RuntimeException {

    public record RowError(int index, String message) {}

    private final List<RowError> rowErrors;

    public BulkClassValidationException(String message, List<RowError> rowErrors) {
        super(message);
        this.rowErrors = rowErrors != null ? List.copyOf(rowErrors) : Collections.emptyList();
    }

    public List<RowError> getRowErrors() {
        return rowErrors;
    }
}
