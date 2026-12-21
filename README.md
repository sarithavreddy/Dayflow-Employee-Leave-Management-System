# Dayflow – Employee Leave Management System

A React + Spring Boot leave-management application with session-based authentication and server-enforced role permissions.

## Requirements
- Java 21
- Maven 3.9+
- Node.js 20+ and npm

## Run the backend
Open a terminal in `backend` and run:

```powershell
$env:JAVA_HOME = "D:\Java\jdk-21\jdk-21.0.13.1+2"
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
mvn spring-boot:run
```

The backend runs at `http://localhost:8081`. H2 data is stored in `backend/data/leavesdb`.

### First HR Admin login
On a new database, Dayflow creates one initial HR Admin account:

- Email: `admin@dayflow.local`
- Temporary password: `Dayflow@123`
- Portal: HR Admin

**Change this temporary password immediately at first login.** For a non-demo deployment, set environment variables before starting the backend:

```powershell
$env:DAYFLOW_ADMIN_EMAIL = "your-hr-admin@company.com"
$env:DAYFLOW_ADMIN_PASSWORD = "Use-A-Unique-Strong-Password"
mvn spring-boot:run
```

The initial account is created only if the database has no HR Admin account. If the database already has an HR Admin account, its credentials are not reset.

## Run the frontend
Open a second terminal in `frontend` and run:

```powershell
npm install
npm run dev
```

Open `http://localhost:5173`.

## Account workflow
1. Sign in through the HR Admin portal with the initial credentials.
2. Change the temporary password when prompted.
3. Open **Employees → Create account**.
4. Enter the employee/manager name, work email, role and team name.
5. Share the generated temporary password securely with that person. It is shown only once in the account-created dialog.
6. The new user selects their own portal on the welcome page and signs in using that email and temporary password. They must change it on first login.

For a manager to see a team's requests, assign the manager and the relevant employees the exact same team name when creating their accounts. A manager cannot decide their own leave request or requests outside their assigned team.

## Permissions
- **Employee:** Submit leave requests, view their own requests and cancel their own pending requests.
- **Manager:** Submit their own leave request, view requests from their assigned team, and approve/reject team requests. They cannot approve their own request.
- **HR Admin:** View all leave requests, create/deactivate accounts, view reports, and approve/reject requests.

Role selection on the welcome page is only a portal choice. The backend verifies the account's actual role at sign-in and enforces access rules on protected endpoints. Hiding a button in React is not used as the security boundary.

## Important deployment notes
- This starter project uses a local H2 database and HTTP for local development. For production, use HTTPS, a managed database, backups, secure secret management, and a properly configured deployment origin.
- Temporary credentials are displayed to HR after account creation; email delivery is not configured.
- The application uses session cookies and BCrypt password hashing. Do not expose the development H2 database or console publicly.
