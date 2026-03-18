const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Message = require('../models/Message');

// Store active users
const activeUsers = new Map();

const socketHandler = (io) => {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;

      if (!token) {
        return next(new Error('Authentication error'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.id;

      const user = await User.findById(decoded.id);
      if (!user) {
        return next(new Error('User not found'));
      }

      next();
    } catch (error) {
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', async (socket) => {
    console.log(`User connected: ${socket.userId}`);

    // Update user status to online
    await User.findByIdAndUpdate(socket.userId, { status: 'online' });
    activeUsers.set(socket.userId, socket.id);

    // Broadcast user is online
    io.emit('user_online', { userId: socket.userId });

    // Socket events
    socket.on('join_room', (roomId) => {
      socket.join(roomId);
      socket.broadcast.to(roomId).emit('user_joined', {
        userId: socket.userId,
        message: 'joined the room',
      });
    });

    socket.on('leave_room', (roomId) => {
      socket.leave(roomId);
      socket.broadcast.to(roomId).emit('user_left', {
        userId: socket.userId,
        message: 'left the room',
      });
    });

    socket.on('send_message', async (data) => {
      try {
        const { content, roomId, recipientId, fileUrl, fileType, fileName } =
          data;

        // Save message to database
        const message = await Message.create({
          content,
          sender: socket.userId,
          room: roomId,
          recipient: recipientId,
          fileUrl,
          fileType,
          fileName,
        });

        const populatedMessage = await message
          .populate('sender', 'username avatar')
          .populate('recipient', 'username avatar');

        // Emit message
        if (roomId) {
          io.to(roomId).emit('receive_message', populatedMessage);
        } else if (recipientId) {
          const recipientSocket = activeUsers.get(recipientId);
          if (recipientSocket) {
            io.to(recipientSocket).emit('receive_message', populatedMessage);
          }
          socket.emit('receive_message', populatedMessage);
        }
      } catch (error) {
        socket.emit('message_error', { message: error.message });
      }
    });

    socket.on('typing', (data) => {
      const { roomId, recipientId } = data;

      if (roomId) {
        socket.broadcast.to(roomId).emit('user_typing', {
          userId: socket.userId,
          isTyping: true,
        });
      } else if (recipientId) {
        const recipientSocket = activeUsers.get(recipientId);
        if (recipientSocket) {
          io.to(recipientSocket).emit('user_typing', {
            userId: socket.userId,
            isTyping: true,
          });
        }
      }
    });

    socket.on('stop_typing', (data) => {
      const { roomId, recipientId } = data;

      if (roomId) {
        socket.broadcast.to(roomId).emit('user_typing', {
          userId: socket.userId,
          isTyping: false,
        });
      } else if (recipientId) {
        const recipientSocket = activeUsers.get(recipientId);
        if (recipientSocket) {
          io.to(recipientSocket).emit('user_typing', {
            userId: socket.userId,
            isTyping: false,
          });
        }
      }
    });

    socket.on('call_user', (data) => {
      const { to, offer } = data;
      const recipientSocket = activeUsers.get(to);

      if (recipientSocket) {
        io.to(recipientSocket).emit('incoming_call', {
          from: socket.userId,
          offer,
        });
      }
    });

    socket.on('answer_call', (data) => {
      const { to, answer } = data;
      const recipientSocket = activeUsers.get(to);

      if (recipientSocket) {
        io.to(recipientSocket).emit('call_answered', {
          from: socket.userId,
          answer,
        });
      }
    });

    socket.on('ice_candidate', (data) => {
      const { to, candidate } = data;
      const recipientSocket = activeUsers.get(to);

      if (recipientSocket) {
        io.to(recipientSocket).emit('ice_candidate', {
          from: socket.userId,
          candidate,
        });
      }
    });

    socket.on('end_call', (data) => {
      const { to } = data;
      const recipientSocket = activeUsers.get(to);

      if (recipientSocket) {
        io.to(recipientSocket).emit('call_ended', {
          from: socket.userId,
        });
      }
    });

    socket.on('disconnect', async () => {
      console.log(`User disconnected: ${socket.userId}`);

      // Update user status to offline
      await User.findByIdAndUpdate(socket.userId, {
        status: 'offline',
        lastSeen: new Date(),
      });

      activeUsers.delete(socket.userId);
      io.emit('user_offline', { userId: socket.userId });
    });
  });
};

module.exports = socketHandler;
