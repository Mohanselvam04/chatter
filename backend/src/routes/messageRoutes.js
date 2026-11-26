import { Router } from 'express';
import {
  getConversations,
  getMessages,
  sendMessage,
  getUsers
} from '../controllers/messageController.js';
import { authenticateJwt } from '../middleware/auth.js';

const router = Router();

router.get('/conversations', authenticateJwt, getConversations);
router.get('/users', authenticateJwt, getUsers);
router.get('/:userId', authenticateJwt, getMessages);
router.post('/', authenticateJwt, sendMessage);

export default router;
