package com.example.attendance.dto;

public class StudentImportDto {
    private String studentId;
    private String name;
    private String email;
    private String gender;
    private String classGroupName;

    public StudentImportDto() {}

    public StudentImportDto(String studentId, String name, String email, String classGroupName) {
        this.studentId = studentId;
        this.name = name;
        this.email = email;
        this.classGroupName = classGroupName;
        this.gender = "Nam";
    }

    public StudentImportDto(String studentId, String name, String email, String gender, String classGroupName) {
        this.studentId = studentId;
        this.name = name;
        this.email = email;
        this.gender = gender;
        this.classGroupName = classGroupName;
    }

    public String getStudentId() {
        return studentId;
    }

    public void setStudentId(String studentId) {
        this.studentId = studentId;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getGender() {
        return gender != null ? gender : "Nam";
    }

    public void setGender(String gender) {
        this.gender = gender;
    }

    public String getClassGroupName() {
        return classGroupName;
    }

    public void setClassGroupName(String classGroupName) {
        this.classGroupName = classGroupName;
    }
}
