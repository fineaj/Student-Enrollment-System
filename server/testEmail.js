
require('dotenv').config();

const transporter = require('./config/email');

async function testEmail() {
    try {
        console.log('Checking Gmail connection...');

        await transporter.verify();

        console.log('Gmail connection successful!');

        const result = await transporter.sendMail({
            from: `"Student Enrollment System" <${process.env.EMAIL_USER}>`,
            to: process.env.EMAIL_USER,
            subject: 'Student Enrollment System - Email Test',
            text: 'Congratulations! Your Student Enrollment System can now send emails successfully.'
        });

        console.log('Test email sent successfully!');
        console.log('Message ID:', result.messageId);

    } catch (error) {
        console.error('Email test failed:', error.message);
    }
}

testEmail();
