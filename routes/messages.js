const express = require('express');
const router = express.Router();
const messageModel = require('../schemas/messages');
const { checkLogin } = require('../utils/authHandler');
const { uploadImage } = require('../utils/upload');
const mongoose = require('mongoose');

// 1. GET "/userID" - ( lấy toàn toàn bộ message from: user hiện tại, to :userID và from: userID và to:user hiện tại )
router.get('/:userID', checkLogin, async (req, res) => {
    try {
        const currentUserID = req.user._id;
        const targetUserID = req.params.userID;

        const messages = await messageModel.find({
            $or: [
                { from: currentUserID, to: targetUserID },
                { from: targetUserID, to: currentUserID }
            ]
        }).sort({ createdAt: 1 });

        res.json(messages);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// 2. POST "/" - Phụ trách gửi tin nhắn (text hoặc file)
router.post('/', checkLogin, uploadImage.single('file'), async (req, res) => {
    try {
        const from = req.user._id;
        const { to, text } = req.body;

        let messageContent = {
            type: 'text',
            text: text
        };

        if (req.file) {
            messageContent = {
                type: 'file',
                text: req.file.path // Đường dẫn đến file
            };
        }

        const newMessage = new messageModel({
            from,
            to: new mongoose.Types.ObjectId(to),
            messageContent
        });

        await newMessage.save();
        res.status(201).json(newMessage);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// 3. GET "/" - Lấy message cuối cùng của mỗi user mà user hiện tại nhắn tin hoặc ngược lại
router.get('/', checkLogin, async (req, res) => {
    try {
        const currentUserID = req.user._id;

        const lastMessages = await messageModel.aggregate([
            {
                $match: {
                    $or: [
                        { from: currentUserID },
                        { to: currentUserID }
                    ]
                }
            },
            {
                $sort: { createdAt: -1 }
            },
            {
                $group: {
                    _id: {
                        $cond: [
                            { $eq: ["$from", currentUserID] },
                            "$to",
                            "$from"
                        ]
                    },
                    lastMessage: { $first: "$$ROOT" }
                }
            },
            {
                $replaceRoot: { newRoot: "$lastMessage" }
            }
        ]);

        res.json(lastMessages);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;
