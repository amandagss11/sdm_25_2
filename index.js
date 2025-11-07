// index.js (Novo Ponto de Entrada)
require('dotenv').config(); // Garante que o .env seja carregado primeiro
const app = require('./src/app');
const PORT = process.env.PORT || 3300; // Define a porta de onde o servidor está rodando

// Liga o servidor usando a porta definida
app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
    console.log(`Acesse: http://localhost:${PORT}`);
});