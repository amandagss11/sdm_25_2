const express = require('express');
const app = express();

// --- 1. Importação dos Módulos de Rotas ---
// Rotas Públicas
const cidadesRoutes = require('./routes/cidades');
const clientesRoutes = require('./routes/clientes');
const categoriasRoutes = require('./routes/categorias');
const pedidosRoutes = require('./routes/pedidos');
const produtosPublicoRoutes = require('./routes/produtos_publico'); // GET /produtos

// Rotas de Administração
const produtosRoutes = require('./routes/produtos'); // POST, PUT, DELETE /admin/produtos

// --- 2. Middlewares Globais ---
// Middleware para entender JSON (corpo da requisição)
app.use(express.json());

// --- 3. Carregamento das Rotas ---

// Rotas Públicas/Comuns (Sem prefixo /admin)
app.use('/cidades', cidadesRoutes);
app.use('/clientes', clientesRoutes);
app.use('/categorias', categoriasRoutes);
app.use('/pedidos', pedidosRoutes);
app.use('/produtos', produtosPublicoRoutes); // Mapeia para GET /produtos

// Rotas de Administração (Com prefixo /admin)
app.use('/admin/produtos', produtosRoutes); // Mapeia para /admin/produtos

// Exporta o objeto 'app' pronto para ser ligado pelo index.js
module.exports = app;