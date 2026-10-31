package com.example.attendance.dto;

public class StudentImportDto {
    private String studentId;
    private String name;
    private String email;
    private String gender;
    private String phone;
    private String dob;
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

    public StudentImportDto(String studentId, String name, String email, String gender, String phone, String dob, String classGroupName) {
        this.studentId = studentId;
        this.name = name;
        this.email = email;
        this.gender = gender;
        this.phone = phone;
        this.dob = dob;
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

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    public String getDob() {
        return dob;
    }

    public void setDob(String dob) {
        this.dob = dob;
    }

    public String getClassGroupName() {
        return classGroupName;
    }

    public void setClassGroupName(String classGroupName) {
        this.classGroupName = classGroupName;
    }
}
