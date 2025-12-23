# Maarga - Biker Group Safety Platform

## 🏍️ Overview

Maarga is a comprehensive real-time safety and navigation platform designed specifically for biker groups. It provides live location tracking, emergency SOS features, group management, and real-time communication to ensure safe and connected group rides.

## ✨ Features

### 🔐 Authentication & User Management
- Secure user registration and login
- JWT-based authentication with refresh tokens
- Profile management and settings

### 👥 Group Management
- Create and join biker groups with invite codes
- Admin controls and member management
- Real-time member status tracking

### 📍 Real-time Location Tracking
- Live GPS tracking with high accuracy
- Interactive maps powered by OpenLayers
- Member location visualization on map

### 🚨 Safety Features
- One-tap SOS emergency alerts
- Automatic stop detection
- Radius monitoring and breach alerts
- Emergency event escalation system

### 💬 Communication
- Real-time group chat
- Location-based messages
- Emergency notifications

### 📊 Analytics & Monitoring
- Ride statistics and history
- Safety analytics dashboard
- Group activity monitoring

## 🛠️ Technology Stack

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web application framework
- **MongoDB** - Database with Mongoose ODM
- **Socket.IO** - Real-time communication
- **JWT** - Authentication and authorization
- **bcrypt** - Password hashing
- **Joi** - Data validation
- **node-cron** - Scheduled tasks

### Frontend
- **React.js** - User interface library
- **React Router** - Client-side routing
- **OpenLayers** - Interactive maps
- **Socket.IO Client** - Real-time communication
- **Axios** - HTTP client
- **Tailwind CSS** - Styling framework
- **React Hook Form** - Form management
- **React Hot Toast** - Notifications

## 🚀 Quick Start

### Prerequisites
- Node.js (v16 or higher)
- MongoDB Atlas account (or local MongoDB)
- npm or yarn package manager

### Backend Setup

1. **Navigate to backend directory:**
   ```bash
   cd backend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Create environment file:**
   ```bash
   cp .env.example .env
   ```

4. **Configure environment variables in `.env`:**
   ```env
   NODE_ENV=development
   PORT=5000
   MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/maarga
   JWT_SECRET=your-super-secure-jwt-secret
   JWT_REFRESH_SECRET=your-super-secure-refresh-secret
   JWT_ACCESS_EXPIRES_IN=15m
   JWT_REFRESH_EXPIRES_IN=7d
   CORS_ORIGIN=http://localhost:3000
   ```

5. **Start the backend server:**
   ```bash
   npm run dev
   ```

### Frontend Setup

1. **Navigate to frontend directory:**
   ```bash
   cd frontend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables in `.env`:**
   ```env
   REACT_APP_API_URL=http://localhost:5000/api
   REACT_APP_SOCKET_URL=http://localhost:5000
   ```

4. **Start the frontend development server:**
   ```bash
   npm start
   ```

The application will be available at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000/api

## 📱 Usage

### Getting Started

1. **Register an Account:**
   - Visit the registration page
   - Enter your details (name, email, phone)
   - Create a secure password

2. **Create or Join a Group:**
   - Create a new biker group with custom settings
   - Or join an existing group using an invite code

3. **Enable Location Tracking:**
   - Allow location permissions in your browser
   - Your location will be shared with group members in real-time

4. **Use Safety Features:**
   - Access the SOS button for emergencies
   - Monitor group members' locations on the map
   - Receive automatic safety alerts

### Demo Account
For testing purposes, you can use:
- **Email:** demo@maarga.com
- **Password:** demo123

## 🌐 Deployment

### Backend Deployment (Render)

1. **Connect your GitHub repository to Render**

2. **Set environment variables:**
   ```env
   NODE_ENV=production
   MONGODB_URI=your-production-mongodb-uri
   JWT_SECRET=your-production-jwt-secret
   JWT_REFRESH_SECRET=your-production-refresh-secret
   CORS_ORIGIN=https://your-frontend-domain.vercel.app
   ```

3. **Deploy with build command:**
   ```bash
   npm install && npm run build
   ```

### Frontend Deployment (Vercel)

1. **Connect your GitHub repository to Vercel**

2. **Set environment variables:**
   ```env
   REACT_APP_API_URL=https://your-backend.onrender.com/api
   REACT_APP_SOCKET_URL=https://your-backend.onrender.com
   ```

3. **Deploy with build settings:**
   - Build Command: `npm run build`
   - Output Directory: `build`

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/logout` - User logout

### Groups
- `GET /api/groups` - Get user's groups
- `POST /api/groups` - Create a new group
- `POST /api/groups/join` - Join group with invite code
- `GET /api/groups/:id` - Get group details
- `POST /api/groups/:id/leave` - Leave group

### Emergency
- `POST /api/emergency/sos` - Create SOS emergency
- `POST /api/emergency/:id/acknowledge` - Acknowledge emergency
- `GET /api/emergency/history` - Get emergency history

### Socket.IO Events
- `location-update` - Send/receive location updates
- `emergency-sos` - Emergency alerts
- `member-joined` - Member join notifications
- `group-message` - Chat messages

## 🔐 Security Features

- **Password Hashing:** bcrypt with salt rounds
- **JWT Tokens:** Access and refresh token system
- **Rate Limiting:** API request rate limiting
- **CORS Protection:** Configured cross-origin resource sharing
- **Input Validation:** Comprehensive data validation
- **Security Headers:** Helmet.js security headers

## 📊 Database Schema

### User Model
```javascript
{
  name: String,
  email: String (unique),
  phone: String (unique),
  password: String (hashed),
  refreshTokens: [String],
  currentLocation: {
    latitude: Number,
    longitude: Number,
    timestamp: Date
  }
}
```

### Group Model
```javascript
{
  name: String,
  description: String,
  admin: ObjectId (User),
  inviteCode: String (unique),
  maxMembers: Number,
  settings: {
    radiusMeters: Number,
    stopTimeoutMinutes: Number
  }
}
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

For support, email support@maarga.com or join our community Discord server.

## 🙏 Acknowledgments

- OpenLayers for interactive mapping
- Socket.IO for real-time communication
- MongoDB Atlas for cloud database hosting
- Heroicons for beautiful icons
- Tailwind CSS for styling system

---

**Made with ❤️ for the biker community**

*Stay safe, ride together with Maarga!*