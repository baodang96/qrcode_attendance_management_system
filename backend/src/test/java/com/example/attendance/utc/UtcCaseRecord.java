package com.example.attendance.utc;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Bản ghi kết quả thực thi tự động của một Unit Test Case theo chuẩn mẫu báo cáo UTC.
 */
public class UtcCaseRecord {
    public String featureGroup;
    public String functionCode;
    public String functionName;
    public int linesOfCode;
    public String testRequirement;
    public String utcid;
    public String type; // N, A, B
    public String precondition;
    public Map<String, String> inputs = new LinkedHashMap<>();
    public String expectedReturn;
    public String actualReturn;
    public String expectedException;
    public String actualException;
    public String expectedLogMessage;
    public String actualLogMessage;
    public String status; // P or F
    public String executedDate;
    public String defectId;
    public String note;

    public UtcCaseRecord() {}
}
