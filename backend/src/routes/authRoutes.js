import { Router } from 'express';
import {
  register,
  verifyRegistrationOtp,
  resendRegistrationOtp,
  login,
  lookupUser,
  forgotPassword,
  resetPassword,
  getMe,
  listUsers,
  firebaseLogin,
  firebaseRegister,
  verifyResetCode,
  confirmResetPassword,
  getAdminCardVisibility,
  setAdminCardVisibility,
  getStudentCardVisibility,
  setStudentCardVisibility
} from '../controllers/authController.js';
import { authenticateJwt } from '../middleware/auth.js';

const router = Router();

router.post('/register', register);
router.post('/verify-registration-otp', verifyRegistrationOtp);
router.post('/resend-registration-otp', resendRegistrationOtp);
router.post('/login', login);
router.post('/lookup', lookupUser);
router.get('/lookup/:identifier', lookupUser);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.get('/me', authenticateJwt, getMe);
router.get('/users', listUsers);

// Firebase & Student_Libary endpoints
router.post('/firebase-login', firebaseLogin);
router.post('/firebase-register', firebaseRegister);
router.post('/verify-reset-code', verifyResetCode);
router.post('/confirm-reset-password', confirmResetPassword);

// Card visibility endpoints
router.get('/admin-card-visibility', getAdminCardVisibility);
router.post('/admin-card-visibility', setAdminCardVisibility);
router.get('/student-card-visibility', getStudentCardVisibility);
router.post('/student-card-visibility', setStudentCardVisibility);

export default router;
