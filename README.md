# PLM Enterprise - Document & Workflow Management System

## Project Overview
This is a full-stack Product Lifecycle Management (PLM) system developed with Node.js, Express, and MongoDB. The system features multi-role dashboards (Engineer, Manager, DGM) with secure JWT authentication, document upload/download with cache busting, approval workflows, and Excel export functionality.

---

## Features
- Role-based authentication and authorization with JWT
- Document management with Multer file uploads and automatic old file deletion
- Multi-role dashboards for different user access levels
- Real-time approval workflows (Approve, Reject, Release)
- Export item data to Excel files
- Deployed on Windows IIS with URL Rewrite and ARR reverse proxy
- Windows service setup (NSSM/PM2) for high availability
- Firewall and permission optimizations to handle file locking and access errors

---

## Tech Stack
- **Backend:** Node.js, Express.js
- **Database:** MongoDB with Mongoose ORM
- **Authentication:** JWT (JSON Web Tokens)
- **File Upload:** Multer middleware
- **Frontend:** Static HTML/JS/CSS served from Express `public` folder
- **Deployment:** IIS server on Windows with reverse proxy

---
