import 'reflect-metadata';
import http from 'http';
import app from './app';
import dotenv from 'dotenv';
import AppDataSource from './config/database';

dotenv.config();

// Use numeric port for listen
const PORT = parseInt(process.env.PORT || '3052', 10);
AppDataSource.initialize()
    .then(() => {
       
        const server = http.createServer(app);
        // Bind to port only; log full URL
        server.listen(PORT, () => {
            console.log(`Server is running at http://localhost:${PORT}`);
        });
    })
    .catch((error) => {
        console.error('Database connection failed:', error);
    });
