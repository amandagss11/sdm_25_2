// src/routes/categorias.js
const express = require('express');
const router = express.Router();
const db = require('../../db'); 

// ROTA: POST /categorias (Cadastrar Categoria)
router.post('/', async (req, res) => {
    const { nome } = req.body;
    try {
        const [result] = await db.query('INSERT INTO categorias (nome) VALUES (?)', [nome]);
        res.status(201).json({ id: result.insertId, message: 'Categoria criada.' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Erro ao criar categoria.' });
    }
});

module.exports = router;