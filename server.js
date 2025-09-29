// server.js — HTTPS mínimo

const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const multer = require('multer');
const https = require('https');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// === Certificados servercrt y serverkey auto firmados
const options = {
  key: fs.readFileSync(path.join(__dirname, 'server.key')),
  cert: fs.readFileSync(path.join(__dirname, 'server.crt')),
};

// === Middlewares de seguridad y base
app.use(helmet());
app.use(cors({
  // el tu front ahora entra por HTTPS en el mismo puerto
  origin: 'https://localhost:3000',
  credentials: true,
}));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: 'secreto-muy-seguro-y-largo',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: true,           // 👈 necesario en HTTPS
    maxAge: 86400000,
  },
}));

// === Multer para solo permitir subir imágenes
const upload = multer({
  dest: 'public/uploads/',
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB
  },
  fileFilter: (req, file, cb) => {
    // Solo imágenes
    const filetypes = /jpeg|jpg|png|gif/;

    // Verificar extensión
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());

    // Verificar MIME
    const mimetype = filetypes.test(file.mimetype);

    if (extname && mimetype) {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten imágenes (jpg, jpeg, png, gif)'));
    }
  }
});

module.exports = upload;

// === Conexión y creación de tablas SQLite
const db = new sqlite3.Database('./database.db');

db.run(`CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE,
  password TEXT,
  role TEXT DEFAULT 'user'
)`);

db.run(`CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  author TEXT NOT NULL,
  date TEXT NOT NULL
)`);

db.run(`CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  postId INTEGER NOT NULL,
  content TEXT NOT NULL,
  author TEXT NOT NULL,
  date TEXT NOT NULL,
  FOREIGN KEY(postId) REFERENCES posts(id)
)`);

// === Middleware de autenticación
function isAuthenticated(req, res, next) {
  if (req.session.user) return next();
  return res.status(401).json({ error: 'No autorizado' });
}

// === Rutas
app.post('/api/register', (req, res) => {
  const { username, password } = req.body;

  if (
    typeof username !== 'string' ||
    typeof password !== 'string' ||
    username.trim().length < 3 ||
    password.trim().length < 4 ||
    username.length > 30 ||
    password.length > 100
  ) {
    return res.status(400).json({ error: 'Datos inválidos' });
  }

  db.get('SELECT * FROM users WHERE username = ?', [username.trim()], (err, user) => {
    if (user) return res.status(409).json({ error: 'El usuario ya existe' });
    db.run(
      'INSERT INTO users (username, password, role) VALUES (?, ?, ?)',
      [username.trim(), password.trim(), 'user'],
      function (err2) {
        if (err2) return res.status(500).json({ error: 'Error al registrar usuario' });
        res.status(201).json({ message: 'Usuario creado exitosamente' });
      }
    );
  });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  db.get(
    'SELECT * FROM users WHERE username = ? AND password = ?',
    [username.trim(), password.trim()],
    (err, user) => {
      if (user) {
        req.session.user = { id: user.id, username: user.username, role: user.role };
        res.json({ message: 'Login exitoso', user: req.session.user });
      } else {
        res.status(401).json({ error: 'Credenciales inválidas' });
      }
    }
  );
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => res.json({ message: 'Sesión cerrada' }));
});

app.get('/api/user', (req, res) => {
  if (req.session.user) return res.json({ user: req.session.user });
  return res.status(401).json({ error: 'No autenticado' });
});

app.post('/api/upload', isAuthenticated, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No se subió ningún archivo' });
  const fileUrl = `/uploads/${req.file.filename}`;
  res.json({ url: fileUrl });
});

app.post('/api/posts', isAuthenticated, (req, res) => {
  const { title, content } = req.body;
  const author = req.session.user.username;
  const date = new Date().toISOString();

  if (
    typeof title !== 'string' ||
    typeof content !== 'string' ||
    title.trim().length < 3 ||
    content.trim().length < 5 ||
    title.length > 100 ||
    content.length > 1000
  ) {
    return res.status(400).json({ error: 'Datos inválidos en el post' });
  }

  db.run(
    'INSERT INTO posts (title, content, author, date) VALUES (?, ?, ?, ?)',
    [title.trim(), content.trim(), author, date],
    function (err) {
      if (err) return res.status(500).json({ error: 'Error al crear el post' });
      res.status(201).json({
        id: this.lastID,
        title: title.trim(),
        content: content.trim(),
        author,
        date,
      });
    }
  );
});

app.put('/api/posts/:id', isAuthenticated, (req, res) => {
  const postId = parseInt(req.params.id);
  const { title, content } = req.body;

  if (
    typeof title !== 'string' ||
    typeof content !== 'string' ||
    title.trim().length < 3 ||
    content.trim().length < 10 ||
    title.length > 100 ||
    content.length > 1000
  ) {
    return res.status(400).json({ error: 'Datos inválidos en el post' });
  }

  db.get('SELECT * FROM posts WHERE id = ?', [postId], (err, post) => {
    if (!post) return res.status(404).json({ error: 'Post no encontrado' });

    if (req.session.user.username === post.author || req.session.user.role === 'admin') {
      db.run(
        'UPDATE posts SET title = ?, content = ? WHERE id = ?',
        [title.trim(), content.trim(), postId],
        function (err2) {
          if (err2) return res.status(500).json({ error: 'Error al editar el post' });
          res.json({ message: 'Post editado exitosamente' });
        }
      );
    } else {
      res.status(403).json({ error: 'No tienes permiso para editar este post' });
    }
  });
});

app.get('/api/posts', (req, res) => {
  db.all('SELECT * FROM posts ORDER BY date DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Error al obtener posts' });
    res.json(rows);
  });
});

app.get('/api/posts/:id', (req, res) => {
  db.get('SELECT * FROM posts WHERE id = ?', [req.params.id], (err, post) => {
    if (post) return res.json(post);
    return res.status(404).json({ error: 'Post no encontrado' });
  });
});

app.delete('/api/posts/:id', isAuthenticated, (req, res) => {
  db.get('SELECT * FROM posts WHERE id = ?', [req.params.id], (err, post) => {
    if (!post) return res.status(404).json({ error: 'Post no encontrado' });

    if (req.session.user.username === post.author || req.session.user.role === 'admin') {
      db.run('DELETE FROM posts WHERE id = ?', [req.params.id], function (err2) {
        if (err2) return res.status(500).json({ error: 'Error al eliminar el post' });
        db.run('DELETE FROM comments WHERE postId = ?', [req.params.id]);
        res.json({ message: 'Post eliminado exitosamente' });
      });
    } else {
      res.status(403).json({ error: 'No tienes permiso para eliminar este post' });
    }
  });
});

app.post('/api/posts/:id/comments', isAuthenticated, (req, res) => {
  const postId = parseInt(req.params.id);
  const { content } = req.body;
  const author = req.session.user.username;
  const date = new Date().toISOString();

  if (typeof content !== 'string' || content.trim().length < 3 || content.length > 500) {
    return res.status(400).json({ error: 'Comentario inválido' });
  }

  db.run(
    'INSERT INTO comments (postId, content, author, date) VALUES (?, ?, ?, ?)',
    [postId, content.trim(), author, date],
    function (err) {
      if (err) return res.status(500).json({ error: 'Error al agregar comentario' });
      res.status(201).json({
        id: this.lastID,
        postId,
        content: content.trim(),
        author,
        date,
      });
    }
  );
});

app.get('/api/posts/:id/comments', (req, res) => {
  db.all('SELECT * FROM comments WHERE postId = ?', [req.params.id], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Error al obtener comentarios' });
    res.json(rows);
  });
});

// === Servidor: HTTPS 
https.createServer(options, app).listen(PORT, () => {
  console.log(`✅ Servidor HTTPS corriendo en https://localhost:${PORT}`);
});
