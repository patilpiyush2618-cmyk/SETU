# SETU

SETU is a secure community and support platform for Indian armed forces families.

## Features

- JWT account registration and login
- Role-based accounts and administrator approval
- Real-time community rooms using Socket.IO
- MongoDB-persisted text, file, image, and voice messages
- Community membership and community-level administration
- Member promotion, removal, and message moderation
- Official support resources and announcements
- Event listing and registration
- Site administrator dashboard
- Responsive React interface

## Run locally

### Backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
npm start
```

Add a valid MongoDB Atlas URI and JWT secret to `backend/.env`.

### Frontend

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open `http://127.0.0.1:5173`.

## Verification flow

New accounts remain `pending` until an administrator approves them. Pending and rejected users cannot join communities or post messages.

## Deployment

- Backend: Render or another Node.js host
- Frontend: Vercel
- Database: MongoDB Atlas
- Set `MONGO_URI`, `JWT_SECRET`, and `FRONTEND_URL` on the backend
- Set `VITE_API_URL` on the frontend
- Configure persistent disk or Cloudinary storage before public upload deployment
