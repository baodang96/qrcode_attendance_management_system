import { useEffect, useState } from 'react';
import {
  aiAnalyticsService,
  CourseRiskReportDto,
  ModelsMetricsResponse,
} from '../services/aiAnalyticsService';

interface Props {
  courseId: string;
}

function MetricProgressRow({
  label,
  techName,
  percent,
  hint,
  barColor,
}: {
  label: string;
  techName: string;
  percent: number;
  hint: string;
  barColor: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-bold text-[#022448]">
          {label} <span className="font-normal text-slate-400">({techName})</span>
        </span>
        <span className="font-black text-[#022448]">{clamped.toFixed(1)}%</span>
      </div>
      <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
        <div className={`h-full rounded-full ${barColor}`} style={{ width: `${clamped}%` }} />
      </div>
      <p className="text-[10px] text-slate-500 leading-snug">{hint}</p>
    </div>
  );
}

export default function AiRiskAnalyticsTab({ courseId }: Props) {
  const [riskReport, setRiskReport] = useState<CourseRiskReportDto | null>(null);
  const [metrics, setMetrics] = useState<ModelsMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showMetrics, setShowMetrics] = useState(false);

  const loadData = () => {
    setLoading(true);
    setError(null);
    Promise.all([
      aiAnalyticsService.getCourseRiskPredictions(courseId),
      aiAnalyticsService.getModelsMetrics().catch(() => null),
    ])
      .then(([riskData, metricsData]) => {
        setRiskReport(riskData);
        setMetrics(metricsData);
      })
      .catch((err) => {
        console.error('Lỗi tải dự báo AI:', err);
        setError('Không thể tải dữ liệu dự báo AI cho lớp học phần này.');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (courseId) loadData();
  }, [courseId]);

  if (loading) {
    return (
      <div className="p-10 text-center text-xs text-slate-500 font-semibold flex flex-col items-center gap-3">
        <div className="w-7 h-7 border-2 border-[#0055c9] border-t-transparent rounded-full animate-spin" />
        Đang chạy mô hình AI (XGBoost + SHAP) để dự báo nguy cơ cấm thi...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 text-center">
        <p className="text-xs font-bold text-[#ba1a1a] mb-3">{error}</p>
        <button
          type="button"
          onClick={loadData}
          className="px-4 py-2 rounded-xl bg-[#0055c9] text-white text-xs font-bold hover:bg-[#022448]"
        >
          Thử lại
        </button>
      </div>
    );
  }

  if (!riskReport || !riskReport.aiServiceAvailable) {
    return (
      <div className="p-8 text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
          AI Analytics Service tạm thời chưa kết nối
        </div>
        <p className="text-xs text-slate-500">
          Các tính năng điểm danh và báo cáo chuẩn vẫn hoạt động bình thường. Hãy khởi chạy <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">ai-service</code> để kích hoạt dự báo AI.
        </p>
      </div>
    );
  }

  const formatConfidenceVi = (level: 'LOW' | 'MEDIUM' | 'HIGH') => {
    if (level === 'HIGH') return { text: 'Tin cậy cao', cls: 'bg-[#e5eeff] text-[#0055c9]' };
    if (level === 'MEDIUM') return { text: 'Trung bình', cls: 'bg-amber-50 text-amber-700' };
    return { text: 'Ít dữ liệu', cls: 'bg-slate-100 text-slate-500' };
  };

  return (
    <div className="p-6 space-y-5">
      {/* Top Header & Model Reliability Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-black text-[#022448] flex items-center gap-2">
            Dự báo sớm Nguy cơ Cấm thi (XGBoost + SHAP)
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#e5eeff] text-[#0055c9] border border-[#adc8f5]">
              v{riskReport.modelVersion || '1.0.0'}
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Dự đoán xác suất sinh viên vắng ≥ 20% vào cuối kỳ dựa trên {riskReport.sessionsHeld}/{riskReport.totalSessions} buổi đã diễn ra.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {metrics?.aiServiceAvailable && (
            <button
              type="button"
              onClick={() => setShowMetrics((v) => !v)}
              className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[#adc8f5] bg-[#e5eeff] text-[#0055c9] hover:bg-[#d6e4ff] transition-colors"
            >
              {showMetrics ? 'Ẩn chỉ số mô hình' : 'Xem độ tin cậy mô hình'}
            </button>
          )}
          <button
            type="button"
            onClick={loadData}
            className="px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Chạy lại AI
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-xl bg-[#ffdad6]/40 border border-[#ffb4ab]">
          <div className="text-[11px] font-bold uppercase text-[#ba1a1a]">Nguy cơ cao (≥ 70%)</div>
          <div className="text-2xl font-black text-[#ba1a1a] mt-1">{riskReport.highRiskCount} SV</div>
        </div>
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
          <div className="text-[11px] font-bold uppercase text-amber-800">Nguy cơ trung bình (40–69%)</div>
          <div className="text-2xl font-black text-amber-700 mt-1">{riskReport.mediumRiskCount} SV</div>
        </div>
        <div className="p-4 rounded-xl bg-[#d1fae5]/50 border border-[#a7f3d0]">
          <div className="text-[11px] font-bold uppercase text-[#065f46]">Mức an toàn (&lt; 40%)</div>
          <div className="text-2xl font-black text-[#065f46] mt-1">{riskReport.lowRiskCount} SV</div>
        </div>
      </div>

      {/* Collapsible Human-Friendly Model Evaluation & Calibration Metrics */}
      {showMetrics && metrics?.risk_model && metrics?.fraud_model && (
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <div className="text-xs font-black text-[#022448] uppercase tracking-wider">
              Đánh giá Chất lượng & Độ tin cậy Mô hình AI (trên tập kiểm thử độc lập)
            </div>
            <span className="text-[11px] text-slate-500">
              AI chỉ hỗ trợ cảnh báo sớm — Giảng viên luôn là người quyết định cuối cùng
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Model 1 Card */}
            <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div>
                  <div className="text-xs font-black text-[#0055c9]">
                    Mô hình 1: Dự báo sớm Nguy cơ Cấm thi
                  </div>
                  <div className="text-[10px] text-slate-500">Thuật toán: {metrics.risk_model.selected_model}</div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#d1fae5] text-[#065f46]">
                  Độ tin cậy tốt
                </span>
              </div>

              <MetricProgressRow
                label="Khả năng phân biệt SV an toàn & nguy cơ"
                techName="ROC-AUC"
                percent={metrics.risk_model.best_metrics.roc_auc * 100}
                hint="Càng gần 100%, AI phân tách càng chuẩn giữa sinh viên sẽ bị cấm thi và sinh viên đủ điều kiện."
                barColor="bg-[#0055c9]"
              />
              <MetricProgressRow
                label="Độ chính xác khi phát cảnh báo"
                techName="Precision"
                percent={metrics.risk_model.best_metrics.precision * 100}
                hint={`Trung bình cứ 10 sinh viên bị AI cảnh báo thì khoảng ${Math.round(metrics.risk_model.best_metrics.precision * 10)} trường hợp đúng thực tế.`}
                barColor="bg-emerald-500"
              />
              <MetricProgressRow
                label="Tỷ lệ phát hiện không bỏ sót"
                techName="Recall"
                percent={metrics.risk_model.best_metrics.recall * 100}
                hint={`Phát hiện sớm được khoảng ${Math.round(metrics.risk_model.best_metrics.recall * 100)}% sinh viên thực sự có nguy cơ bị cấm thi.`}
                barColor="bg-sky-500"
              />

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600">
                <span>
                  Sai lệch xác suất dự báo <span className="text-slate-400">(ECE)</span>:
                </span>
                <span className="font-bold text-[#022448]">
                  ±{(metrics.risk_model.best_metrics.ece * 100).toFixed(1)}% (sát xác suất thực tế)
                </span>
              </div>
            </div>

            {/* Model 2 Card */}
            <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div>
                  <div className="text-xs font-black text-[#0055c9]">
                    Mô hình 2: Phát hiện Gian lận Điểm danh
                  </div>
                  <div className="text-[10px] text-slate-500">Thuật toán: {metrics.fraud_model.selected_model}</div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#d1fae5] text-[#065f46]">
                  Độ chính xác cao
                </span>
              </div>

              <MetricProgressRow
                label="Khả năng nhận diện hành vi gian lận"
                techName="ROC-AUC"
                percent={metrics.fraud_model.best_metrics.roc_auc * 100}
                hint="Phân biệt rõ giữa lượt quét hợp lệ trong lớp và các hành vi fake GPS, dùng chung máy, gửi PIN."
                barColor="bg-[#0055c9]"
              />
              <MetricProgressRow
                label="Độ chính xác khi gắn cờ nghi vấn"
                techName="Precision"
                percent={metrics.fraud_model.best_metrics.precision * 100}
                hint={`Ít báo nhầm: ~${Math.round(metrics.fraud_model.best_metrics.precision * 100)}% lượt bị gắn cờ là hành vi bất thường thực sự.`}
                barColor="bg-emerald-500"
              />
              <MetricProgressRow
                label="Tỷ lệ bắt được các ca gian lận"
                techName="Recall"
                percent={metrics.fraud_model.best_metrics.recall * 100}
                hint={`Bắt được ~${Math.round(metrics.fraud_model.best_metrics.recall * 100)}% các kịch bản gian lận (fake GPS, quét hộ, di chuyển bất thường).`}
                barColor="bg-sky-500"
              />

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600">
                <span>
                  Sai lệch điểm nghi vấn <span className="text-slate-400">(ECE)</span>:
                </span>
                <span className="font-bold text-[#022448]">
                  ±{(metrics.fraud_model.best_metrics.ece * 100).toFixed(1)}% (hiệu chỉnh ổn định)
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Scrollable Predictions Table (max ~10 rows visible, sticky header like ClassStudentsPage) */}
      {riskReport.predictions.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500">
          Chưa có phiên điểm danh nào trong lớp để chạy dự báo AI.
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto overflow-y-auto max-h-[540px]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#f0f4fc] text-[11px] font-bold text-[#022448] uppercase">
                  <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-4 py-3 text-center w-12">STT</th>
                  <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-4 py-3">MSSV / Họ tên</th>
                  <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-4 py-3 text-center">Đã vắng</th>
                  <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-4 py-3 text-center">Xác suất cấm thi (AI)</th>
                  <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-4 py-3 text-center">Độ tin cậy</th>
                  <th className="sticky top-0 z-20 bg-[#f0f4fc] border-b border-iuh-100 px-4 py-3">Giải thích yếu tố ảnh hưởng (SHAP)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {riskReport.predictions.map((p, idx) => {
                  const conf = formatConfidenceVi(p.confidenceLevel);
                  return (
                    <tr key={p.studentId} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-2.5 text-center font-bold text-slate-400">{idx + 1}</td>
                      <td className="px-4 py-2.5">
                        <div className="font-bold text-[#022448]">{p.studentName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{p.studentCode || p.studentId}</div>
                      </td>
                      <td className="px-4 py-2.5 text-center font-bold text-slate-700">
                        {p.totalAbsences}/{p.sessionsHeld}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-lg font-extrabold text-xs ${
                            p.riskLevel === 'HIGH'
                              ? 'bg-[#ffdad6] text-[#ba1a1a]'
                              : p.riskLevel === 'MEDIUM'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-[#d1fae5] text-[#065f46]'
                          }`}
                        >
                          {p.riskPercent.toFixed(1)}% ({p.riskLevel === 'HIGH' ? 'Cao' : p.riskLevel === 'MEDIUM' ? 'Trung bình' : 'An toàn'})
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${conf.cls}`}>
                          {conf.text}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <ul className="list-disc list-inside space-y-0.5 text-[11px] text-slate-600">
                          {p.reasons.map((r, i) => (
                            <li key={i}>{r}</li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 bg-[#f8fafc] border-t border-slate-200 text-[11px] text-slate-500 font-medium flex items-center justify-between">
            <span>Tổng cộng <strong className="text-[#022448]">{riskReport.predictions.length}</strong> sinh viên (cuộn dọc để xem thêm)</span>
            <span>Sắp xếp theo mức nguy cơ giảm dần</span>
          </div>
        </div>
      )}
    </div>
  );
}
