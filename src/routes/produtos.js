// src/routes/produtos.js
const express = require('express');
const router = express.Router();
const db = require('../../db'); // Importa a conexão com o banco

// --- ROTAS DE GERENCIAMENTO (ADMIN) ---

// [ADMIN] POST /admin/produtos (Criação de Produto)
router.post('/', async (req, res) => {
    const { nome, preco, quantidade, categoria_id } = req.body;
    if (!nome || !preco || !quantidade || !categoria_id) {
        return res.status(400).json({ message: 'Nome, Preço, Quantidade e Categoria ID são obrigatórios.' });
    }
    try {
        const query = 'INSERT INTO produtos (nome, preco, quantidade, categoria_id) VALUES (?, ?, ?, ?)';
        const [result] = await db.query(query, [nome, preco, quantidade, categoria_id]);
        res.status(201).json({ id: result.insertId, message: 'Produto criado com sucesso.' });
    } catch (error) {
        console.error(error);
        // Pode ser um erro de Chave Estrangeira (categoria_id inválida)
        res.status(500).json({ message: 'Erro ao criar produto.' });
    }
});

// [ADMIN] PUT /admin/produtos/:id (Atualização de Produto)
router.put('/:id', async (req, res) => {
    const { id } = req.params;
    const { nome, preco, quantidade, categoria_id } = req.body;

    const updates = [];
    const values = [];

    if (nome) { updates.push('nome = ?'); values.push(nome); }
    if (preco) { updates.push('preco = ?'); values.push(preco); }
    if (quantidade) { updates.push('quantidade = ?'); values.push(quantidade); }
    if (categoria_id) { updates.push('categoria_id = ?'); values.push(categoria_id); }

    if (updates.length === 0) {
        return res.status(400).json({ message: 'Nenhum campo para atualizar fornecido.' });
    }

    try {
        const query = `UPDATE produtos SET ${updates.join(', ')} WHERE id = ?`;
        const [result] = await db.query(query, [...values, id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Produto não encontrado.' });
        }
        res.status(200).json({ message: 'Produto atualizado com sucesso.' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Erro ao atualizar produto.' });
    }
});

// [ADMIN] DELETE /admin/produtos/:id (Exclusão de Produto)
router.delete('/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const [result] = await db.query('DELETE FROM produtos WHERE id = ?', [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Produto não encontrado.' });
        }
        res.status(200).json({ message: 'Produto excluído com sucesso.' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Erro ao excluir produto.' });
    }
});


// --- ROTAS PÚBLICAS (Cliente) ---

// [PÚBLICO] GET /produtos (Consulta de produtos disponíveis)
// Note que esta rota NÃO tem o prefixo /admin. Ela deve ser carregada em outro lugar.
// Se seu app.js carregou todas as rotas aqui, a URL final será /admin/produtos
// Vamos reconfigurar o app.js para ter duas importações para produtos.

module.exports = router;