import axios from 'axios';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api',
  headers: { 'Content-Type': 'application/json' }
});

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // En el propio login, un 401 es "contraseña incorrecta": recargar borraría el aviso.
    const esLogin = error.config?.url === '/users/login';
    if (typeof window !== 'undefined' && error.response?.status === 401 && !esLogin) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (data) => api.post('/users/register', data),
  login: (data) => api.post('/users/login', data),
  verifyEmail: (token) => api.get(`/users/verify/${encodeURIComponent(token)}`),
  getProfile: () => api.get('/users/profile'),
  updateAvatar: (avatar) => api.put('/users/avatar', { avatar }),
  uploadAvatar: (formData) => api.post('/users/avatar/upload', formData, {
  headers: { 'Content-Type': 'multipart/form-data' }
}),
updateProfile: (data) => api.put('/users/profile', data),
  getSiguiendo: () => api.get('/users/siguiendo'),
  getSeguidores: () => api.get('/users/seguidores'),
  getFavoritos: () => api.get('/users/favoritos'),
  guardarFavorito: (tipo, { id, nombre, imagen }) => api.put(`/users/favoritos/${tipo}`, { anilistId: id, nombre, imagen: imagen || null }),
  quitarFavorito: (tipo) => api.delete(`/users/favoritos/${tipo}`),
};

// El backend solo guarda lo mínimo de cada anime; el resto se pide siempre a AniList.
export const animesAPI = {
  getGuardado: (anilistId) => api.get(`/animes/anilist/${anilistId}`),
  guardar: ({ anilist_id, titulo, imagen_grande }) =>
    api.post('/animes/anilist', { anilistId: anilist_id, titulo: titulo.slice(0, 255), imagen: imagen_grande || null })
};

// Lo que se puede ver de los demás. Qué es público lo decide el backend.
const rutaPerfil = (username) => `/perfiles/${encodeURIComponent(username)}`;
export const perfilesAPI = {
  buscar: (query) => api.get('/perfiles', { params: { query } }),
  get: (username) => api.get(rutaPerfil(username)),
  getLista: (username, id) => api.get(`${rutaPerfil(username)}/listas/${encodeURIComponent(id)}`),
  seguir: (username) => api.post(`${rutaPerfil(username)}/seguir`),
  dejarDeSeguir: (username) => api.delete(`${rutaPerfil(username)}/seguir`)
};

export const listasAPI = {
  getAll: () => api.get('/listas'),
  create: (nombre, color) => api.post('/listas', { nombre, color }),
  update: (id, nombre, color) => api.put(`/listas/${id}`, { nombre, color }),
  setPrivacidad: (id, publica) => api.patch(`/listas/${id}/privacidad`, { publica }),
  delete: (id) => api.delete(`/listas/${id}`),
  getAnimes: (id) => api.get(`/listas/${id}/animes`),
  // El total de episodios solo se usa en «Completed», donde se marcan todos como vistos.
  addAnime: async (id, anime) => {
    const { data } = await animesAPI.guardar(anime);
    return api.post(`/listas/${id}/animes`, { animeId: data.animeId, episodios: anime.episodios ?? undefined });
  },
  removeAnime: (id, animeId) => api.delete(`/listas/${id}/animes/${animeId}`),
  // Para deshacer: vuelve a poner en la lista un anime que el backend ya tiene guardado
  devolverAnime: (id, animeId, episodios) => api.post(`/listas/${id}/animes`, { animeId, episodios }),
  moverAnime: (id, animeId, destino, episodios) => api.patch(`/listas/${id}/animes/${animeId}/mover`, { destino, episodios }),
  updateProgress: (id, animeId, episodios_vistos) =>
    api.patch(`/listas/${id}/animes/${animeId}/progress`, { episodios_vistos })
};


export const foroAPI = {
  getHilos: (animeId, pagina) => api.get(`/foro/animes/${animeId}/hilos`, { params: { pagina } }),
  getHilo: (id, pagina) => api.get(`/foro/hilos/${encodeURIComponent(id)}`, { params: { pagina } }),
  crearHilo: (animeId, { titulo, texto }) => api.post(`/foro/animes/${animeId}/hilos`, { titulo, texto }),
  responder: (id, texto) => api.post(`/foro/hilos/${encodeURIComponent(id)}/mensajes`, { texto }),
  editar: (id, datos) => api.put(`/foro/mensajes/${id}`, datos),
  eliminar: (id) => api.delete(`/foro/mensajes/${id}`),
  reportar: (id, motivo) => api.post(`/foro/mensajes/${id}/reportes`, { motivo })
};

export const adminAPI = {
  getDashboard: () => api.get('/admin/dashboard'),
  getUsuarios: () => api.get('/admin/usuarios'),
  updateRol: (id, rol) => api.put(`/admin/usuarios/${id}/rol`, { rol }),
  deleteUsuario: (id) => api.delete(`/admin/usuarios/${id}`),
  getResenias: () => api.get('/admin/resenias'),
  deleteResenia: (id) => api.delete(`/admin/resenias/${id}`),
   getEstadisticas: () => api.get('/admin/estadisticas'),
  getReportes: (pagina) => api.get('/admin/foro/reportes', { params: { pagina } }),
  ocultarMensaje: (id, oculto) => api.patch(`/admin/foro/mensajes/${id}`, { oculto }),
  descartarReportes: (id) => api.post(`/admin/foro/mensajes/${id}/descartar`),
  cerrarHilo: (id, cerrado) => api.patch(`/admin/foro/hilos/${id}`, { cerrado }),
  bloquearEnForo: (id, bloqueado) => api.patch(`/admin/usuarios/${id}/foro`, { bloqueado }),
};

export const puntuacionesAPI = {
  rate: (animeId, valor) => api.post(`/puntuaciones/animes/${animeId}/rate`, { valor }),
  getMyRating: (animeId) => api.get(`/puntuaciones/animes/${animeId}/my-rating`),
  deleteRating: (animeId) => api.delete(`/puntuaciones/animes/${animeId}/rate`),
  getAverage: (animeId) => api.get(`/puntuaciones/animes/${animeId}/average`),
  getMyRatings: () => api.get('/puntuaciones/my-ratings')
};

export const reseniasAPI = {
  create: (animeId, texto) => api.post(`/resenias/anime/${animeId}`, { texto }),
  getByAnime: (animeId) => api.get(`/resenias/anime/${animeId}`),
  getMyReviews: () => api.get('/resenias/user/my-reviews'),
  update: (id, texto) => api.put(`/resenias/${id}`, { texto }),
  delete: (id) => api.delete(`/resenias/${id}`),
  toggleLike: (id) => api.post(`/resenias/${id}/like`)
};

export const statsAPI = {
  getResumen: () => api.get('/stats'),
  getTiempo: () => api.get('/stats/tiempo'),
  getPuntuaciones: () => api.get('/stats/puntuaciones')
};


export default api;