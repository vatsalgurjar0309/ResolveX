# ResolveX — Presentation Credentials Guide

> **Note:** This file is for presentation and evaluation use only. All portal accounts listed below are seeded directly in Supabase with zero preloaded demo complaints so the platform launches in a clean production state.

---

## 1. Student Account (Primary Demo Student)

| Field | Value |
| --- | --- |
| **Name** | Vatsal Gurjar |
| **Role** | `student` |
| **Enrollment / Student ID** | `0827CS251292` |
| **Email** | `vatsalmgurjar@gmail.com` |
| **Password** | `vatsal123` |
| **Program** | B.Tech CSE |
| **Login Route** | `/login?role=student` |

Students can sign in using either Enrollment (`0827CS251292`) or Email (`vatsalmgurjar@gmail.com`). New students can also self-register at `/register`.

---

## 2. Staff Accounts (Department Operations)

| Department / Office | Role | Account ID | Email | Password | Routed Queue Mapping |
| --- | --- | --- | --- | --- | --- |
| **Electrical Department** | `staff` | `staff-electrical` | `vatsal.mukesh.gurjar.9na@gmail.com` | `staff123` | Electrical (`Electrical`, `Electrical Maintenance`) |
| **IT Services** | `staff` | `staff-it` | `it@resolvex.in` | `staff123` | IT (`IT Services`, `Academic IT`) |
| **Maintenance** | `staff` | `staff-maintenance` | `maintenance@resolvex.in` | `staff123` | Plumbing & Facilities (`Plumbing`, `Facilities`) |
| **Security** | `staff` | `staff-security` | `security@resolvex.in` | `staff123` | Security (`Security`, `Emergency Response Team`, `Medical Services`) |
| **Administration** | `staff` | `staff-administration` | `administration@resolvex.in` | `staff123` | Administration (`Administration`, `Academic Affairs`, `Finance Department`, `Library Administration`) |
| **Hostel Management** | `staff` | `staff-hostel` | `hostel@resolvex.in` | `staff123` | Hostel (`Hostel Management`, `Hostel Administration`, `Housekeeping`, `Maintenance`) |

All Staff accounts sign in at `/login?role=staff` using either Account ID or Email.

---

## 3. Admin / Principal Account

| Field | Value |
| --- | --- |
| **Name** | Campus Administrator |
| **Role** | `admin` (Principal Access) |
| **Account ID** | `admin-principal` |
| **Email** | `admin@resolvex.in` |
| **Password** | `admin123` |
| **Login Route** | `/login?role=admin` |

---

## 4. Department-to-Engine Routing Reference

| Intelligence Engine Output | Core Supabase Queue | Assigned Staff Account |
| --- | --- | --- |
| `Electrical Maintenance`, `Electrical` | `Electrical` | `vatsal.mukesh.gurjar.9na@gmail.com` |
| `IT Services`, `Academic IT` | `IT` | `it@resolvex.in` |
| `Plumbing`, `Facilities` | `Plumbing` | `maintenance@resolvex.in` |
| `Security`, `Emergency Response Team`, `Medical Services` | `Security` | `security@resolvex.in` |
| `Administration`, `Academic Affairs`, `Finance Department`, `Library Administration` | `Administration` | `administration@resolvex.in` |
| `Hostel Administration`, `Housekeeping`, `Maintenance` | `Hostel` | `hostel@resolvex.in` |
