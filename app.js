// app.js

const dns = require('node:dns').promises;
dns.setServers(['1.1.1.1', '8.8.8.8']); // help fix querySrv ECONNREFUSED on some networks [web:82][web:112]

const express = require('express');
const path = require('path');
const mongoose = require('mongoose');
const multer = require('multer');
require('dotenv').config(); // load .env from project root [web:10][web:59]

const router = require('./routes/shop.js');
const authRouter = require('./routes/auth');
const Product = require('./models/product');
const User = require('./models/user');

const session = require('express-session');
const MongoDbStore = require('connect-mongodb-session')(session);
const csrf = require('csurf');
const csrfProtection = csrf();

// env variables
const MONGODB_URI = process.env.MONGODB_URI;
const PORT = process.env.PORT || 3000;
const SESSION_SECRET = process.env.SECRET_KEY;

console.log('MONGODB_URI:', MONGODB_URI ? 'loaded' : 'NOT LOADED');
console.log('PORT:', PORT);
console.log('SESSION_SECRET:', SESSION_SECRET ? 'loaded' : 'NOT LOADED');

// session store
const store = new MongoDbStore({
  uri: MONGODB_URI,
  databaseName: 'getWareDB', // <-- change to your actual DB name
  collection: 'session'
});

store.on('error', (error) => {
  console.error('Session store error:', error);
});

const app = express();

// multer storage
const Storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'product_images');
  },
  filename: (req, file, cb) => {
    cb(null, file.fieldname + '-' + Date.now() + '-' + file.originalname);
  }
});

const upload = multer({ storage: Storage }).single('image');

// static files
app.use(express.static(path.join(__dirname, 'public')));
app.use('/product_images', express.static(path.join(__dirname, 'product_images')));
app.use(express.urlencoded({ extended: true }));

// views
app.set('view engine', 'pug');
app.set('views', path.join(__dirname, 'views'));

// multer
app.use(upload);

// session
app.use(
  session({
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: store
  })
);

// CSRF
app.use(csrfProtection);

// locals
app.use((req, res, next) => {
  res.locals.csrfToken = req.csrfToken();
  res.locals.isLoggedIn = req.session.isLoggedIn;
  res.locals.admin = req.session.admin;
  if (req.session.user) res.locals.user = req.session.user.name;
  next();
});

// routes
app.use(router);
app.use(authRouter);

// MongoDB connection
mongoose
  .connect(MONGODB_URI)
  .then(() => {
    app.listen(PORT, () => console.log(`Server started successfully on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Mongo connection error:', err);
  });