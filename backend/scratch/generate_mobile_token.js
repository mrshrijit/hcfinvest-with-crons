import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
dotenv.config({ path: './backend/.env' });

const payload = {
    id: '69b69d44f42d13b797f43ea7',
    role: 'user',
    isIB: true
};

const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });
console.log(token);
