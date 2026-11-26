const mongoose = require('mongoose');

const shopSchema = new mongoose.Schema(
    {
        shopName: {
            type: String,
            required: true,
            trim: true
        },
        ownerName: {
            type: String,
            required: true
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true
        },
        phone: {
            type: String,
            required: true
        },
        googleReviewLink: {
            type: String,
            required: true
        },
        username: {
            type: String,
            required: true,
            unique: true
        },
        passwordHash: {
            type: String,
            required: true
        },
        isActive: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model('Shop', shopSchema);