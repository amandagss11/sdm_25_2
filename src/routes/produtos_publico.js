// src/routes/produtos_publico.js
const express = require('express');
const router = express.Router();
const db = require('../../db');

// ROTA: GET /produtos (Consulta de produtos disponíveis)
router.get('/', async (req, res) => {
    try {
        const query = `
            SELECT p.id, p.nome, p.preco, p.quantidade, c.nome AS categoria
            FROM produtos p
            JOIN categorias c ON p.categoria_id = c.id
            WHERE p.quantidade > 0
        `;
        const [rows] = await db.query(query);
        res.status(200).json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Erro interno ao consultar produtos.' });
    }
});

module.exports = router;