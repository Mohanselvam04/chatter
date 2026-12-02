import { Router } from 'express';
import {
  getRooms,
  searchUsers,
  getOrCreateDirectChat,
  createRoom,
  getMessages,
  createMessage,
  reactToMessage
} from '../controllers/chatController.js';

const router = Router();

router.get('/rooms', getRooms);
router.get('/search-users', searchUsers);
router.post('/direct', getOrCreateDirectChat);
router.post('/rooms', createRoom);
router.get('/rooms/:chatId/messages', getMessages);
router.post('/rooms/:chatId/messages', createMessage);
router.post('/messages/:messageId/react', reactToMessage);

export default router;
