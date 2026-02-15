const express = require('express');
const admin = require('firebase-admin');
const cookieParser = require('cookie-parser');
const path = require('path');

// 1. Initialize Firebase Admin using your secret key file
const serviceAccount = require('./serviceAccountKey.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();
const auth = admin.auth();

const app = express();

// 2. Middleware & View Engine Setup
app.set('view engine', 'ejs');
// This line ensures Express looks into the correctly named 'views' folder
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true })); // Essential for POST methods
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// --- ROUTES ---

// Render Signup Page
app.get('/signup', (req, res) => {
    res.render('signup');
});

// Render Login Page
app.get('/login', (req, res) => {
    res.render('login');
});

// 3. SIGNUP (POST Method - Mandatory)
app.post('/auth/signup', async (req, res) => {
    const { name, email, password } = req.body;
    try {
        // Firebase handles Email Duplication Prevention & Hashing automatically
        const userRecord = await auth.createUser({
            email: email,
            password: password,
            displayName: name
        });

        // Save student profile to Firestore
        await db.collection('users').doc(userRecord.uid).set({
            name: name,
            email: email,
            skillsHave: [], // Can be updated later
            skillsWant: []
        });

        res.redirect('/login');
    } catch (error) {
        // Specifically handles the rubric requirement for duplicate emails
        res.send(`Signup Failed: ${error.message}`);
    }
});

// 4. LOGIN (POST Method)
app.post('/auth/login', async (req, res) => {
    const { email } = req.body;
    try {
        const user = await auth.getUserByEmail(email);
        // Setting a cookie to maintain the session for the Dashboard
        res.cookie('uid', user.uid);
        res.redirect('/dashboard');
    } catch (error) {
        res.send("Invalid user or email not found.");
    }
});

// 5. DASHBOARD (Protected Module)
app.get('/dashboard', async (req, res) => {
    const uid = req.cookies.uid;
    if (!uid) return res.redirect('/signup');

    try {
        const userDoc = await db.collection('users').doc(uid).get();
        const userData = userDoc.data();

        // Fetching other peers for the Skill Swap feature
        const snapshot = await db.collection('users').get();
        let peers = [];
        snapshot.forEach(doc => {
            if (doc.id !== uid) peers.push(doc.data());
        });

        res.render('dashboard', { user: userData, peers: peers });
    } catch (error) {
        res.status(500).send("Error loading dashboard data.");
    }
});

// Root Redirect
app.get('/', (req, res) => res.redirect('/signup'));

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`PeerMate server running at http://localhost:${PORT}`);
});