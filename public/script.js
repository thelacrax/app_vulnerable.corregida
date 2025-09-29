document.addEventListener('DOMContentLoaded', () => {
  // Elementos del DOM
  const loginSection = document.getElementById('login-section');
  const postsSection = document.getElementById('posts-section');
  const postDetailSection = document.getElementById('post-detail-section');
  const createPostSection = document.getElementById('create-post-section');
  const registerSection = document.getElementById('register-section');

  const loginForm = document.getElementById('login-form');
  const createPostForm = document.getElementById('create-post-form');
  const commentForm = document.getElementById('comment-form');
  const registerForm = document.getElementById('register-form');

  const postsContainer = document.getElementById('posts-container');
  const postDetailContainer = document.getElementById('post-detail-container');
  const commentsContainer = document.getElementById('comments-container');

  const loginMessage = document.getElementById('login-message');
  const createPostMessage = document.getElementById('create-post-message');
  const registerMessage = document.getElementById('register-message');

  // Navegación
  const homeLink = document.getElementById('home-link');
  const loginLink = document.getElementById('login-link');
  const registerLink = document.getElementById('register-link');
  const logoutLink = document.getElementById('logout-link');
  const createPostLink = document.getElementById('create-post-link');
  const backToPosts = document.getElementById('back-to-posts');
  const loginLinkRegister = document.getElementById('login-link-register');

  // Estado de la aplicación
  let currentUser = null;
  let currentPostId = null;
  let editingPostId = null; // ← Modo edición unificado

  // Mostrar sección de registro
  registerLink.addEventListener('click', (e) => {
    e.preventDefault();
    showRegisterSection();
  });

  // Volver al login desde el registro
  if (loginLinkRegister) {
    loginLinkRegister.addEventListener('click', (e) => {
      e.preventDefault();
      showLoginSection();
    });
  }

  // Enviar formulario de registro
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    await registerUser();
  });

  // Event Listeners
  homeLink.addEventListener('click', (e) => {
    e.preventDefault();
    showPostsSection();
  });

  loginLink.addEventListener('click', (e) => {
    e.preventDefault();
    showLoginSection();
  });

  logoutLink.addEventListener('click', (e) => {
    e.preventDefault();
    logout();
  });

  createPostLink.addEventListener('click', (e) => {
    e.preventDefault();
    // Al crear, salimos del modo edición
    editingPostId = null;
    document.getElementById('create-post-title').textContent = 'Crear Nuevo Post';
    createPostForm.reset();
    showCreatePostSection();
  });

  backToPosts.addEventListener('click', (e) => {
    e.preventDefault();
    showPostsSection();
  });

  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    login();
  });

  // *** UNIFICADO: crear o editar 
  createPostForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = document.getElementById('post-title').value;
    const content = document.getElementById('post-content').value;

    if (editingPostId) {
      editPost(editingPostId, title, content);
      editingPostId = null;
      document.getElementById('create-post-title').textContent = 'Crear Nuevo Post';
    } else {
      createPost();
    }
  });

  commentForm.addEventListener('submit', (e) => {
    e.preventDefault();
    addComment();
  });

  // Funciones de autenticación
  async function checkAuthentication() {
    try {
      const response = await fetch('/api/user');
      if (response.ok) {
        const data = await response.json();
        currentUser = data.user;
        updateUI();
        showPostsSection();
        loadPosts();
      } else {
        showLoginSection();
      }
    } catch (error) {
      console.error('Error al verificar autenticación:', error);
      showLoginSection();
    }
  }

  async function login() {
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;

    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();

      if (response.ok) {
        currentUser = data.user;
        updateUI();
        showPostsSection();
        loadPosts();
        showMessage(loginMessage, 'Login exitoso', 'success');
      } else {
        showMessage(loginMessage, data.error, 'error');
      }
    } catch (error) {
      console.error('Error al iniciar sesión:', error);
      showMessage(loginMessage, 'Error al iniciar sesión', 'error');
    }
  }

  async function logout() {
    try {
      await fetch('/api/logout', { method: 'POST' });
      currentUser = null;
      updateUI();
      showLoginSection();
    } catch (error) {
      console.error('Error al cerrar sesión:', error);
    }
  }

  // Funciones de UI
  function updateUI() {
    if (currentUser) {
      loginLink.style.display = 'none';
      logoutLink.style.display = 'inline-block';
      createPostLink.style.display = 'inline-block';
      registerLink.style.display = 'none';
    } else {
      loginLink.style.display = 'inline-block';
      logoutLink.style.display = 'none';
      createPostLink.style.display = 'none';
      registerLink.style.display = 'inline-block';
    }
  }

  function showLoginSection() {
    loginSection.style.display = 'block';
    postsSection.style.display = 'none';
    postDetailSection.style.display = 'none';
    createPostSection.style.display = 'none';
    registerSection.style.display = 'none';
  }

  function showPostsSection() {
    loginSection.style.display = 'none';
    postsSection.style.display = 'block';
    postDetailSection.style.display = 'none';
    createPostSection.style.display = 'none';
    registerSection.style.display = 'none';
  }

  function showPostDetailSection() {
    loginSection.style.display = 'none';
    postsSection.style.display = 'none';
    postDetailSection.style.display = 'block';
    createPostSection.style.display = 'none';
    registerSection.style.display = 'none';
  }

  function showCreatePostSection() {
    loginSection.style.display = 'none';
    postsSection.style.display = 'none';
    postDetailSection.style.display = 'none';
    createPostSection.style.display = 'block';
    registerSection.style.display = 'none';
  }

  function showRegisterSection() {
    loginSection.style.display = 'none';
    postsSection.style.display = 'none';
    postDetailSection.style.display = 'none';
    createPostSection.style.display = 'none';
    registerSection.style.display = 'block';
    clearMessages();
  }

  function clearMessages() {
    loginMessage.textContent = '';
    createPostMessage.textContent = '';
    registerMessage.textContent = '';
    registerMessage.style.display = 'none';
  }

  function showMessage(element, message, type) {
    element.textContent = message;
    element.className = type;
    element.style.display = 'block';
    setTimeout(() => { element.style.display = 'none'; }, 5000);
  }

  // Registro de usuario
  async function registerUser() {
    const username = document.getElementById('register-username').value;
    const password = document.getElementById('register-password').value;

    try {
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();

      if (response.ok) {
        showMessage(registerMessage, 'Usuario creado exitosamente', 'success');
        registerForm.reset();
        setTimeout(() => showLoginSection(), 1500);
      } else {
        showMessage(registerMessage, data.error, 'error');
      }
    } catch (error) {
      console.error('Error al registrar usuario:', error);
      showMessage(registerMessage, 'Error al registrar usuario', 'error');
    }
  }

  // Funciones de posts
  async function loadPosts() {
    try {
      const response = await fetch('/api/posts');
      const posts = await response.json();

      postsContainer.innerHTML = '';

      posts.forEach(post => {
        const postCard = createPostCard(post);
        postsContainer.appendChild(postCard);
      });
    } catch (error) {
      console.error('Error al cargar posts:', error);
    }
  }

  function createPostCard(post) {
    const card = document.createElement('div');
    card.className = 'post-card';

    const date = new Date(post.date).toLocaleString();

    card.innerHTML = `
      <h3>${post.title}</h3>
      <div class="post-meta">Por ${post.author} - ${date}</div>
      <div class="post-content">${post.content}</div>
      <div class="post-actions">
        <button class="btn-detalles" data-id="${post.id}" type="button">Ver Detalles</button>
        ${(currentUser && (currentUser.username === post.author || currentUser.role === 'admin')) ? `<button class="btn-editar" data-id="${post.id}" type="button">Editar</button>` : ''}
        ${(currentUser && currentUser.role === 'admin') ? `<button class="btn-eliminar" data-id="${post.id}" type="button">Eliminar</button>` : ''}
      </div>
    `;

    return card;
  }

  async function viewPost(postId) {
    currentPostId = postId;

    try {
      const response = await fetch(`/api/posts/${postId}`);
      if (!response.ok) {
        postDetailContainer.innerHTML = '<p>Post no encontrado.</p>';
        showPostDetailSection();
        return;
      }
      const post = await response.json();

      postDetailContainer.innerHTML = `
        <h2>${post.title}</h2>
        <div class="post-meta">Por ${post.author} - ${new Date(post.date).toLocaleString()}</div>
        <div class="post-content">${post.content}</div>
        <div class="post-actions">
          ${(currentUser && (currentUser.username === post.author || currentUser.role === 'admin')) ? `<button class="btn-editar-detalle" data-id="${post.id}" type="button">Editar</button>` : ''}
          ${(currentUser && currentUser.role === 'admin') ? `<button class="btn-eliminar-detalle" data-id="${post.id}" type="button">Eliminar Post</button>` : ''}
        </div>
      `;

      await loadComments(postId);
      showPostDetailSection();
    } catch (error) {
      console.error('Error al cargar post:', error);
      postDetailContainer.innerHTML = '<p>Error al cargar el post.</p>';
      showPostDetailSection();
    }
  }

  async function deletePost(postId) {
    if (!confirm('¿Estás seguro de que quieres eliminar este post?')) return;

    try {
      const response = await fetch(`/api/posts/${postId}`, { method: 'DELETE' });
      if (response.ok) {
        showPostsSection();
        loadPosts();
      } else {
        alert('Error al eliminar el post');
      }
    } catch (error) {
      console.error('Error al eliminar post:', error);
      alert('Error al eliminar el post');
    }
  }

  async function createPost() {
    const title = document.getElementById('post-title').value;
    const content = document.getElementById('post-content').value;
    const fileInput = document.getElementById('post-file');

    try {
      let imageUrl = null;

      // Si hay un archivo, subirlo primero
      if (fileInput && fileInput.files.length > 0) {
        const formData = new FormData();
        formData.append('file', fileInput.files[0]);

        const uploadResponse = await fetch('/api/upload', { method: 'POST', body: formData });
        if (uploadResponse.ok) {
          const uploadData = await uploadResponse.json();
          imageUrl = uploadData.url;
        }
      }

      // Crear el post
      const postContent = imageUrl ? `${content}<br><img src="${imageUrl}" class="post-image" alt="Imagen del post">` : content;

      const response = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content: postContent })
      });

      if (response.ok) {
        showMessage(createPostMessage, 'Post creado exitosamente', 'success');
        createPostForm.reset();
        showPostsSection();
        loadPosts();
      } else {
        const data = await response.json();
        showMessage(createPostMessage, data.error, 'error');
      }
    } catch (error) {
      console.error('Error al crear post:', error);
      showMessage(createPostMessage, 'Error al crear post', 'error');
    }
  }

  // Editar post
  async function editPost(postId, title, content) {
    try {
      const response = await fetch(`/api/posts/${postId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content })
      });
      const data = await response.json();
      if (response.ok) {
        showMessage(createPostMessage, 'Post editado exitosamente', 'success');
        showPostsSection();
        loadPosts();
        createPostForm.reset();
      } else {
        showMessage(createPostMessage, data.error, 'error');
      }
    } catch (error) {
      showMessage(createPostMessage, 'Error al editar el post', 'error');
    }
  }

  // Mostrar formulario de edición de post 
  async function showEditPostForm(postId) {
    try {
      const response = await fetch(`/api/posts/${postId}`);
      const post = await response.json();

      // Entramos en modo edición
      editingPostId = postId;

      document.getElementById('create-post-title').textContent = 'Editar Post';
      document.getElementById('post-title').value = post.title;
      document.getElementById('post-content').value = post.content.replace(/<br><img.*$/, '');

      showCreatePostSection();
    } catch (err) {
      console.error('Error al preparar edición:', err);
    }
  }

  // Comentarios
  async function loadComments(postId) {
    try {
      const response = await fetch(`/api/posts/${postId}/comments`);
      const comments = await response.json();

      commentsContainer.innerHTML = '';

      comments.forEach(comment => {
        const commentElement = createCommentElement(comment);
        commentsContainer.appendChild(commentElement);
      });
    } catch (error) {
      console.error('Error al cargar comentarios:', error);
    }
  }

  function createCommentElement(comment) {
    const commentDiv = document.createElement('div');
    commentDiv.className = 'comment';

    const date = new Date(comment.date).toLocaleString();

    commentDiv.innerHTML = `
      <div class="comment-meta">Por ${comment.author} - ${date}</div>
      <div class="comment-content">${comment.content}</div>
    `;

    return commentDiv;
  }

  async function addComment() {
    const content = document.getElementById('comment-content').value;

    try {
      const response = await fetch(`/api/posts/${currentPostId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content })
      });

      if (response.ok) {
        commentForm.reset();
        loadComments(currentPostId);
      } else {
        const data = await response.json();
        alert(data.error);
      }
    } catch (error) {
      console.error('Error al agregar comentario:', error);
      alert('Error al agregar comentario');
    }
  }

  // Delegación de eventos para botones dinámicos
  postsContainer.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;

    if (btn.classList.contains('btn-detalles')) {
      viewPost(btn.dataset.id);
    }
    if (btn.classList.contains('btn-editar')) {
      showEditPostForm(btn.dataset.id);
    }
    if (btn.classList.contains('btn-eliminar')) {
      deletePost(btn.dataset.id);
    }
  });

  postDetailContainer.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;

    if (btn.classList.contains('btn-editar-detalle')) {
      showEditPostForm(btn.dataset.id);
    }
    if (btn.classList.contains('btn-eliminar-detalle')) {
      deletePost(btn.dataset.id);
    }
  });

  // Inicializar
  checkAuthentication();
});
