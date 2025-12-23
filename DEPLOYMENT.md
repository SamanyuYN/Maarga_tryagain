# Maarga Deployment Guide

## 🚀 Production Deployment Instructions

### Backend Deployment on Render

1. **Create a Render Account**
   - Go to [render.com](https://render.com) and sign up
   - Connect your GitHub account

2. **Create Web Service**
   - Click "New +" → "Web Service"
   - Connect your GitHub repository
   - Select the `backend` folder as the root directory

3. **Configure Build Settings**
   ```
   Name: maarga-backend
   Environment: Node
   Region: Oregon (US West)
   Branch: main
   Build Command: npm install
   Start Command: npm start
   ```

4. **Environment Variables**
   Add these environment variables in Render dashboard:
   ```
   NODE_ENV=production
   PORT=10000
   MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/maarga
   JWT_SECRET=your-super-secure-jwt-secret-min-32-characters
   JWT_REFRESH_SECRET=your-super-secure-refresh-secret-min-32-characters
   JWT_ACCESS_EXPIRES_IN=15m
   JWT_REFRESH_EXPIRES_IN=7d
   CORS_ORIGIN=https://your-frontend-domain.vercel.app
   ```

5. **Deploy Backend**
   - Click "Create Web Service"
   - Wait for deployment to complete
   - Note your backend URL: `https://your-app-name.onrender.com`

### Frontend Deployment on Vercel

1. **Create a Vercel Account**
   - Go to [vercel.com](https://vercel.com) and sign up
   - Connect your GitHub account

2. **Deploy Frontend**
   - Click "New Project"
   - Import your GitHub repository
   - Select the `frontend` folder as the root directory

3. **Configure Build Settings**
   ```
   Framework Preset: Create React App
   Root Directory: frontend
   Build Command: npm run build
   Output Directory: build
   Install Command: npm install
   ```

4. **Environment Variables**
   Add these environment variables in Vercel dashboard:
   ```
   REACT_APP_API_URL=https://your-backend.onrender.com/api
   REACT_APP_SOCKET_URL=https://your-backend.onrender.com
   REACT_APP_APP_NAME=Maarga
   REACT_APP_VERSION=1.0.0
   ```

5. **Deploy Frontend**
   - Click "Deploy"
   - Wait for deployment to complete
   - Note your frontend URL: `https://your-app-name.vercel.app`

### MongoDB Atlas Setup

1. **Create MongoDB Atlas Account**
   - Go to [mongodb.com/atlas](https://mongodb.com/atlas)
   - Create a free account

2. **Create Cluster**
   - Choose "Shared" (free tier)
   - Select a region close to your Render deployment
   - Name your cluster: `maarga-cluster`

3. **Database Configuration**
   - Create database user with read/write permissions
   - Add IP addresses to whitelist (0.0.0.0/0 for all IPs or specific IPs)
   - Get connection string from "Connect" → "Connect your application"

4. **Connection String Format**
   ```
   mongodb+srv://<username>:<password>@maarga-cluster.xxxxx.mongodb.net/maarga?retryWrites=true&w=majority
   ```

### Post-Deployment Configuration

1. **Update CORS Origins**
   - In your backend environment variables, update `CORS_ORIGIN` to your frontend URL
   - Redeploy backend if needed

2. **Test the Application**
   - Visit your frontend URL
   - Register a new account
   - Test location tracking and group features
   - Verify WebSocket connection works

3. **SSL/HTTPS**
   - Both Render and Vercel provide HTTPS by default
   - Ensure all API calls use HTTPS URLs

### Environment Variables Reference

#### Backend (.env)
```env
NODE_ENV=production
PORT=10000
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/maarga
JWT_SECRET=your-super-secure-jwt-secret-at-least-32-characters
JWT_REFRESH_SECRET=your-super-secure-refresh-secret-at-least-32-characters
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
CORS_ORIGIN=https://your-frontend-domain.vercel.app
```

#### Frontend (.env.production)
```env
REACT_APP_API_URL=https://your-backend.onrender.com/api
REACT_APP_SOCKET_URL=https://your-backend.onrender.com
REACT_APP_APP_NAME=Maarga
REACT_APP_VERSION=1.0.0
```

### Custom Domain (Optional)

#### Frontend Custom Domain
1. In Vercel dashboard, go to your project settings
2. Click "Domains" tab
3. Add your custom domain
4. Configure DNS records as instructed

#### Backend Custom Domain
1. In Render dashboard, go to your service settings
2. Click "Custom Domains" tab
3. Add your custom domain
4. Configure DNS records as instructed

### Monitoring and Maintenance

1. **Logs Monitoring**
   - Render provides built-in logging
   - Vercel provides function logs and analytics

2. **Uptime Monitoring**
   - Consider using services like UptimeRobot
   - Set up alerts for downtime

3. **Database Monitoring**
   - MongoDB Atlas provides monitoring dashboards
   - Set up alerts for connection issues

4. **Error Tracking**
   - Consider integrating Sentry for error tracking
   - Add `REACT_APP_SENTRY_DSN` environment variable

### Troubleshooting

#### Common Issues

1. **CORS Errors**
   - Ensure `CORS_ORIGIN` in backend matches frontend URL exactly
   - Include protocol (https://) in the URL

2. **WebSocket Connection Failed**
   - Verify `REACT_APP_SOCKET_URL` points to backend URL
   - Ensure backend is deployed and running

3. **Location Not Working**
   - Requires HTTPS for geolocation API
   - Verify both frontend and backend are using HTTPS

4. **Database Connection Issues**
   - Check MongoDB Atlas IP whitelist
   - Verify connection string format
   - Ensure database user has correct permissions

### Security Checklist

- [ ] Strong JWT secrets (at least 32 characters)
- [ ] MongoDB Atlas IP whitelist configured
- [ ] CORS properly configured
- [ ] HTTPS enabled on both frontend and backend
- [ ] Environment variables secured
- [ ] Rate limiting enabled
- [ ] Input validation implemented

### Performance Optimization

1. **Frontend Optimization**
   - Code splitting implemented
   - Images optimized
   - Service worker for caching

2. **Backend Optimization**
   - Database indexes created
   - Response compression enabled
   - Connection pooling configured

3. **CDN (Optional)**
   - Vercel includes CDN by default
   - Consider Cloudflare for additional optimization

### Scaling Considerations

1. **Database Scaling**
   - MongoDB Atlas auto-scaling available
   - Consider sharding for large datasets

2. **Backend Scaling**
   - Render supports auto-scaling
   - Consider load balancing for high traffic

3. **Frontend Scaling**
   - Vercel handles scaling automatically
   - Consider edge functions for dynamic content

---

**📞 Support**

If you encounter issues during deployment:
1. Check the logs in Render/Vercel dashboards
2. Verify all environment variables are set correctly  
3. Test API endpoints manually
4. Check browser console for frontend errors

**🎉 Congratulations!**

Your Maarga application is now live and ready for biker groups to use safely!