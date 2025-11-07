// src/routes/clientes.js
const express = require('express');
const router = express.Router();
const db = require('../../db'); // Importa o db.js

// ROTA: POST /clientes (Cadastrar Cliente)
router.post('/', async (req, res) => {
    const { nome, altura, nascimento, cidade_id } = req.body;
    if (!nome || !nascimento || !cidade_id) {
        return res.status(400).json({ message: 'Nome, Nascimento e Cidade ID são obrigatórios.' });
    }
    try {
        const query = 'INSERT INTO clientes (nome, altura, nascimento, cidade_id) VALUES (?, ?, ?, ?)';
        const [result] = await db.query(query, [nome, altura, nascimento, cidade_id]);
        res.status(201).json({ id: result.insertId, message: 'Cliente cadastrado com sucesso!' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Erro interno ao cadastrar cliente.' });
    }
});

module.exports = router;