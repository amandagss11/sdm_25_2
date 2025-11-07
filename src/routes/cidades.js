// src/routes/cidades.js
const express = require('express');
const router = express.Router(); // Objeto Router do Express
const db = require('../../db'); // Importa o db.js (suba dois níveis de pasta)

// ROTA: POST /cidades (Cadastrar Cidade)
router.post('/', async (req, res) => {
    const { nome } = req.body;
    try {
        const [result] = await db.query('INSERT INTO cidades (nome) VALUES (?)', [nome]);
        res.status(201).json({ id: result.insertId, message: 'Cidade cadastrada.' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Erro ao cadastrar cidade.' });
    }
});

// ROTA: GET /cidades (Listar Cidades)
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT id, nome FROM cidades');
        res.status(200).json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Erro interno ao consultar cidades.' });
    }
});

module.exports = router; // Exporta o objeto router com as rotas