import 'reflect-metadata';
import http from 'http';
import app from './app';
import dotenv from 'dotenv';
import AppDataSource from './config/database';
import { startOrderExpirySweep } from './services/orderExpiry.service';

dotenv.config();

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
