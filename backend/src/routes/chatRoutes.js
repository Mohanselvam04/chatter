import { Router } from 'express';
import {
  getRooms,
  createRoom,
  getMessages,
  createMessage,
  reactToMessage
} from '../controllers/chatController.js';

const router = Router();

router.get('/rooms', getRooms);
router.post('/rooms', createRoom);
router.get('/rooms/:chatId/messages', getMessages);
router.post('/rooms/:chatId/messages', createMessage);
router.post('/messages/:messageId/react', reactToMessage);

export default router;
