const express = require('express');
const router = express.Router();
const db = require('../../db'); // Importa a conexão com o banco

// ROTA: POST /pedidos (Realiza um novo pedido com controle transacional)
router.post('/', async (req, res) => {
    const { cliente_id, endereco, itens } = req.body;

    // 1. Validação
    if (!cliente_id || !endereco || !itens || itens.length === 0) {
        return res.status(400).json({ message: 'Cliente ID, Endereço e pelo menos um Item são obrigatórios.' });
    }

    let connection; // Variável para armazenar a conexão
    
    try {
        // Inicia a transação
        connection = await db.getConnection();
        await connection.beginTransaction();

        // 2. Insere o novo pedido
        const pedidoQuery = 'INSERT INTO pedidos (cliente_id, endereco) VALUES (?, ?)';
        const [pedidoResult] = await connection.query(pedidoQuery, [cliente_id, endereco]);
        const pedidoId = pedidoResult.insertId;

        // 3. Processa cada item do pedido
        for (const item of itens) {
            const { produto_id, quantidade } = item;
            
            // a. Verifica estoque e preço atual
            const [produtoRows] = await connection.query(
                'SELECT preco, quantidade FROM produtos WHERE id = ?', 
                [produto_id]
            );

            if (produtoRows.length === 0) {
                // Se o produto não existe, a transação falha
                await connection.rollback();
                return res.status(404).json({ message: `Produto ID ${produto_id} não encontrado.` });
            }

            const produto = produtoRows[0];
            const precoUnitario = produto.preco;

            if (produto.quantidade < quantidade) {
                // Se não há estoque suficiente, a transação falha
                await connection.rollback();
                return res.status(400).json({ message: `Estoque insuficiente para o Produto ID ${produto_id}. Disponível: ${produto.quantidade}` });
            }

            // b. Insere item_pedido
            const itemQuery = 'INSERT INTO itens_pedido (pedido_id, produto_id, quantidade, preco_unitario) VALUES (?, ?, ?, ?)';
            await connection.query(itemQuery, [pedidoId, produto_id, quantidade, precoUnitario]);

            // c. Atualiza o estoque do produto
            const novoEstoque = produto.quantidade - quantidade;
            const updateEstoqueQuery = 'UPDATE produtos SET quantidade = ? WHERE id = ?';
            await connection.query(updateEstoqueQuery, [novoEstoque, produto_id]);
        }

        // 4. Confirma a transação
        await connection.commit();
        res.status(201).json({ id: pedidoId, message: 'Pedido realizado com sucesso!' });

    } catch (error) {
        // Em caso de qualquer erro (SQL, validação, etc.), desfaz tudo
        if (connection) {
            await connection.rollback();
        }
        console.error('Erro ao realizar pedido:', error);
        res.status(500).json({ message: 'Erro ao realizar pedido. Todas as alterações foram desfeitas.' });
        
    } finally {
        // Libera a conexão para o pool
        if (connection) {
            connection.release();
        }
    }
});

// ROTA: GET /clientes/:id/pedidos (Consulta de pedidos de um cliente)
router.get('/:clienteId/pedidos', async (req, res) => {
    const { clienteId } = req.params;
    try {
        const query = `
            SELECT 
                p.id AS pedido_id,
                p.data_pedido,
                p.endereco,
                p.status,
                ip.produto_id,
                ip.quantidade,
                ip.preco_unitario,
                prod.nome AS nome_produto
            FROM pedidos p
            JOIN itens_pedido ip ON p.id = ip.pedido_id
            JOIN produtos prod ON ip.produto_id = prod.id
            WHERE p.cliente_id = ?
            ORDER BY p.data_pedido DESC
        `;
        const [rows] = await db.query(query, [clienteId]);

        // Agrupa os itens em pedidos (Lógica de transformação de dados)
        const pedidosMap = {};
        rows.forEach(row => {
            if (!pedidosMap[row.pedido_id]) {
                pedidosMap[row.pedido_id] = {
                    id: row.pedido_id,
                    data_pedido: row.data_pedido,
                    endereco: row.endereco,
                    status: row.status,
                    itens: []
                };
            }
            pedidosMap[row.pedido_id].itens.push({
                produto_id: row.produto_id,
                nome_produto: row.nome_produto,
                quantidade: row.quantidade,
                preco_unitario: row.preco_unitario
            });
        });

        const pedidosAgrupados = Object.values(pedidosMap);

        if (pedidosAgrupados.length === 0) {
            return res.status(404).json({ message: 'Nenhum pedido encontrado para este cliente.' });
        }

        res.status(200).json(pedidosAgrupados);

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Erro interno ao buscar pedidos.' });
    }
});

module.exports = router;