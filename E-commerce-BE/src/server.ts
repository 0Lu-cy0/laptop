import 'reflect-metadata';
import dotenv from 'dotenv';
import http from 'http';

// dotenv.config() PHẢI chạy trước mọi import app (TS CommonJS giữ đúng
// thứ tự require): trước đây config() chạy sau khi app đã import xong
// nên .env local không kịp nạp cho cloudinary.config() lúc import.
dotenv.config();
import app from './app';
import AppDataSource from './config/database';
import { startOrderExpirySweep } from './services/orderExpiry.service';

const PORT = parseInt(process.env.PORT || '3052', 10);
AppDataSource.initialize()
    .then(() => {
       
        const server = http.createServer(app);
        server.listen(PORT, () => {
            console.log(`Server is running at http://localhost:${PORT}`);
            try {
                startOrderExpirySweep();
            } catch (error) {
                console.error('Failed to start order expiry sweep:', error);
            }
        });
    })
    .catch((error) => {
        console.error('Database connection failed:', error);
    });
