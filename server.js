
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const QRCode = require('qrcode');
require('dotenv').config();

const app = express();

// Import Shop Model
const Shop = require('./models/Shop');

// Middleware
app.use(cors());
app.use(express.json());

// ==================================
// 1. SHOP REGISTRATION API
// ==================================

app.post('/api/shops', async (req, res) => {
    try {
        const {
            shopName,
            ownerName,
            email,
            phone,
            googleReviewLink,
            username,
            password
        } = req.body;

        // Validate required fields
        if (
            !shopName ||
            !ownerName ||
            !email ||
            !phone ||
            !googleReviewLink ||
            !username ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: 'All shop registration fields are required'
            });
        }

        // Check existing email or username
        const existingShop = await Shop.findOne({
            $or: [
                { email: email },
                { username: username }
            ]
        });

        if (existingShop) {
            return res.status(409).json({
                success: false,
                message: 'Email or username already exists'
            });
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 10);

        // Create shop
        const shop = new Shop({
            shopName,
            ownerName,
            email,
            phone,
            googleReviewLink,
            username,
            passwordHash
        });

        const savedShop = await shop.save();

        res.status(201).json({
            success: true,
            message: 'Shop registered successfully',
            data: {
                id: savedShop._id,
                shopName: savedShop.shopName,
                ownerName: savedShop.ownerName,
                email: savedShop.email,
                username: savedShop.username
            }
        });

    } catch (error) {
        console.error('Shop Registration Error:', error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// ==================================
// 2. QR CODE GENERATION API
// ==================================

app.get('/api/qr/:shopId', async (req, res) => {
    try {
        const { shopId } = req.params;

        // Validate MongoDB ID
        if (!mongoose.Types.ObjectId.isValid(shopId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid Shop ID'
            });
        }

        // Find shop
        const shop = await Shop.findById(shopId);

        if (!shop) {
            return res.status(404).json({
                success: false,
                message: 'Shop not found'
            });
        }

        // Check Google Review Link
        if (!shop.googleReviewLink) {
            return res.status(400).json({
                success: false,
                message: 'Google Review link is missing'
            });
        }

        // Generate QR Code
        const qrImage = await QRCode.toDataURL(
            shop.googleReviewLink
        );

        res.status(200).json({
            success: true,
            message: 'QR generated successfully',
            shopId: shop._id,
            shopName: shop.shopName,
            qrCode: qrImage
        });

    } catch (error) {
        console.error('QR Generation Error:', error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});


// ==================================
// 3. GOOGLE REVIEW LINK DISCOVERY API
// ==================================

app.post('/api/google/find-review-link', async (req, res) => {
    try {
        const { shopName, address } = req.body;

        // Validate request
        if (!shopName || !address) {
            return res.status(400).json({
                success: false,
                message: 'Shop name and address are required'
            });
        }

        // Check Google API key
        if (!process.env.GOOGLE_MAPS_API_KEY) {
            return res.status(500).json({
                success: false,
                message: 'Google Maps API key is missing'
            });
        }

        // Call Google Places API
        const googleResponse = await fetch(
            'https://places.googleapis.com/v1/places:searchText',
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Goog-Api-Key': process.env.GOOGLE_MAPS_API_KEY,
                    'X-Goog-FieldMask':
                        'places.id,places.displayName,places.formattedAddress,places.googleMapsLinks'
                },
                body: JSON.stringify({
                    textQuery: `${shopName}, ${address}`,
                    regionCode: 'IN',
                    languageCode: 'en',
                    maxResultCount: 5
                })
            }
        );

        const googleData = await googleResponse.json();

        // Handle Google API errors
        if (!googleResponse.ok) {
            console.error('Google Places Error:', googleData);

            return res.status(502).json({
                success: false,
                message: 'Google Places search failed',
                error: googleData.error?.message || 'Unknown Google API error'
            });
        }

        const places = googleData.places || [];

        // No shops found
        if (places.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'No matching shop found on Google'
            });
        }

        // Format matching shops
        const results = places.map(place => ({
            placeId: place.id,
            shopName: place.displayName?.text || '',
            address: place.formattedAddress || '',
            googleReviewUrl:
                place.googleMapsLinks?.writeAReviewUri || null
        }));

        return res.status(200).json({
            success: true,
            message: 'Google shops found successfully',
            totalResults: results.length,
            results
        });

    } catch (error) {
        console.error('Google Review Discovery Error:', error);

        return res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
});



// ==================================
// 3. TEST API
// ==================================

app.get('/', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'QR Review Backend is running!'
    });
});


// ==================================
// 4. MONGODB CONNECTION & SERVER
// ==================================

const PORT = process.env.PORT || 5000;

const MONGODB_URI =
    process.env.MONGODB_URI || process.env.MONGO_URI;

async function startServer() {
    try {

        if (!MONGODB_URI) {
            throw new Error(
                'MongoDB URI is missing. Check your .env file.'
            );
        }

        await mongoose.connect(MONGODB_URI);

        console.log('MongoDB Atlas Connected Successfully');

        app.listen(PORT, () => {
            console.log(
                `Server running on http://localhost:${PORT}`
            );
        });

    } catch (error) {

        console.error(
            'Server Startup Failed:',
            error.message
        );

        process.exit(1);
    }
}

startServer();
