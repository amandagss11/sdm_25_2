// index.js

const express = require('express');
const db = require('./db');
const app = express();
const PORT = 3000;

app.use(express.json());

// ---------------------------------------------------------------------
// 1. ROTAS DE CADASTRO/SETUP (Para preencher o banco no início)
// ---------------------------------------------------------------------

// Cadastrar Categoria (Admin)
app.post('/categorias', async (req, res) => {
    const { nome } = req.body;
    try {
        const [result] = await db.query('INSERT INTO categorias (nome) VALUES (?)', [nome]);
        res.status(201).json({ id: result.insertId, message: 'Categoria criada.' });
    } catch (error) {
        res.status(500).json({ message: 'Erro ao criar categoria.' });
    }
});

// Cadastrar Cidade (Admin)
app.post('/cidades', async (req, res) => {
    const { nome } = req.body;
    try {
        const [result] = await db.query('INSERT INTO cidades (nome) VALUES (?)', [nome]);
        res.status(201).json({ id: result.insertId, message: 'Cidade cadastrada.' });
    } catch (error) {
        res.status(500).json({ message: 'Erro ao cadastrar cidade.' });
    }
});


// ---------------------------------------------------------------------
// 2. ROTAS PÚBLICAS E DE CLIENTES
// ---------------------------------------------------------------------

/**
 * [CLIENTE] 1. Consulta de produtos disponíveis (GET /produtos)
 * Mostra apenas produtos com estoque > 0.
 */
app.get('/produtos', async (req, res) => {
    try {
        const query = `
            SELECT p.id, p.nome, p.preco, p.quantidade, c.nome as categoria
            FROM produtos p
            JOIN categorias c ON p.categoria_id = c.id
            WHERE p.quantidade > 0
        `;
        const [rows] = await db.query(query);
        res.status(200).json(rows);
    } catch (error) {
        res.status(500).json({ message: 'Erro interno ao consultar produtos.' });
    }
});

/**
 * [CLIENTE] 2. Cadastro de clientes (POST /clientes)
 */
app.post('/clientes', async (req, res) => {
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

/**
 * [CLIENTE] 3. Realização de um pedido (POST /pedidos)
 * Esta é a parte mais complexa e usa TRANSAÇÕES para garantir que estoque e pedido sejam corretos.
 */
app.post('/pedidos', async (req, res) => {
    const { cliente_id, endereco, itens } = req.body;
    
    // Validação básica
    if (!cliente_id || !endereco || !itens || itens.length === 0) {
        return res.status(400).json({ message: 'Dados incompletos: cliente_id, endereco e itens são obrigatórios.' });
    }

    const connection = await db.getConnection(); // Pega uma conexão para iniciar a Transação

    try {
        await connection.beginTransaction(); // INICIA A TRANSAÇÃO

        // 1. Cria o Pedido principal
        const pedidoQuery = 'INSERT INTO pedidos (cliente_id, endereco, horario) VALUES (?, ?, NOW())';
        const [pedidoResult] = await connection.query(pedidoQuery, [cliente_id, endereco]);
        const pedido_id = pedidoResult.insertId;

        // 2. Insere os itens no Pedido e atualiza o estoque
        for (const item of itens) {
            const { produto_id, quantidade } = item;
            
            // 2.1. Verifica o estoque
            const [produto] = await connection.query('SELECT preco, quantidade FROM produtos WHERE id = ?', [produto_id]);
            
            if (produto.length === 0 || produto[0].quantidade < quantidade) {
                await connection.rollback(); // Desfaz tudo
                return res.status(400).json({ message: `Produto ${produto_id} sem estoque suficiente ou inexistente.` });
            }

            const preco_unitario = produto[0].preco;

            // 2.2. Insere o item na tabela pedidos_produtos
            const itemQuery = 'INSERT INTO pedidos_produtos (pedido_id, produto_id, preco, quantidade) VALUES (?, ?, ?, ?)';
            await connection.query(itemQuery, [pedido_id, produto_id, preco_unitario, quantidade]);

            // 2.3. Atualiza o estoque do produto (diminui a quantidade)
            const estoqueQuery = 'UPDATE produtos SET quantidade = quantidade - ? WHERE id = ?';
            await connection.query(estoqueQuery, [quantidade, produto_id]);
        }

        await connection.commit(); // CONFIRMA A TRANSAÇÃO (tudo deu certo)
        res.status(201).json({ id: pedido_id, message: 'Pedido realizado com sucesso! Estoque atualizado.' });

    } catch (error) {
        await connection.rollback(); // Desfaz tudo em caso de qualquer erro
        console.error(error);
        res.status(500).json({ message: 'Erro ao realizar pedido. Todas as alterações foram desfeitas.' });
    } finally {
        connection.release(); // Libera a conexão
    }
});

/**
 * [CLIENTE] 4. Consulta de pedidos de um cliente (GET /clientes/:cliente_id/pedidos)
 */
app.get('/clientes/:cliente_id/pedidos', async (req, res) => {
    const { cliente_id } = req.params;
    try {
        const query = `
            SELECT 
                p.id as pedido_id, p.horario, p.endereco,
                pp.quantidade as item_quantidade, pp.preco as item_preco_unitario,
                prod.nome as produto_nome
            FROM pedidos p
            JOIN pedidos_produtos pp ON p.id = pp.pedido_id
            JOIN produtos prod ON pp.produto_id = prod.id
            WHERE p.cliente_id = ?
            ORDER BY p.horario DESC;
        `;
        const [rows] = await db.query(query, [cliente_id]);
        
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Nenhum pedido encontrado para este cliente.' });
        }
        
        // Agrupa os itens por pedido para uma resposta mais limpa
        const pedidosAgrupados = rows.reduce((acc, row) => {
            if (!acc[row.pedido_id]) {
                acc[row.pedido_id] = {
                    id: row.pedido_id,
                    horario: row.horario,
                    endereco: row.endereco,
                    itens: []
                };
            }
            acc[row.pedido_id].itens.push({
                nome: row.produto_nome,
                quantidade: row.item_quantidade,
                preco_unitario: row.item_preco_unitario
            });
            return acc;
        }, {});

        res.status(200).json(Object.values(pedidosAgrupados));

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Erro interno ao consultar pedidos.' });
    }
});


// ---------------------------------------------------------------------
// 3. ROTAS DE ADMINISTRAÇÃO (GERENCIAMENTO DE PRODUTOS)
// ---------------------------------------------------------------------

/**
 * [ADMIN] 5.1. Criação de produtos (POST /admin/produtos)
 */
app.post('/admin/produtos', async (req, res) => {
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
        res.status(500).json({ message: 'Erro ao criar produto.' });
    }
});

/**
 * [ADMIN] 5.2. Atualização de produtos (PUT /admin/produtos/:id)
 */
app.put('/admin/produtos/:id', async (req, res) => {
    const { id } = req.params;
    const { nome, preco, quantidade, categoria_id } = req.body;
    
    // Permite atualizar apenas os campos que vieram
    const fields = [];
    const values = [];

    if (nome) { fields.push('nome = ?'); values.push(nome); }
    if (preco) { fields.push('preco = ?'); values.push(preco); }
    if (quantidade) { fields.push('quantidade = ?'); values.push(quantidade); }
    if (categoria_id) { fields.push('categoria_id = ?'); values.push(categoria_id); }
    
    if (fields.length === 0) {
        return res.status(400).json({ message: 'Nenhum campo para atualizar fornecido.' });
    }

    try {
        const query = `UPDATE produtos SET ${fields.join(', ')} WHERE id = ?`;
        const [result] = await db.query(query, [...values, id]);
        
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Produto não encontrado.' });
        }
        
        res.status(200).json({ message: 'Produto atualizado com sucesso.' });
    } catch (error) {
        res.status(500).json({ message: 'Erro ao atualizar produto.' });
    }
});

/**
 * [ADMIN] 5.3. Exclusão de produtos (DELETE /admin/produtos/:id)
 */
app.delete('/admin/produtos/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const [result] = await db.query('DELETE FROM produtos WHERE id = ?', [id]);
        
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Produto não encontrado.' });
        }
        
        res.status(200).json({ message: 'Produto excluído com sucesso.' });
    } catch (error) {
        res.status(500).json({ message: 'Erro ao excluir produto.' });
    }
});


// ---------------------------------------------------------------------
// INÍCIO DO SERVIDOR
// ---------------------------------------------------------------------
app.listen(PORT, () => {
    console.log(`🚀 Servidor rodando na porta ${PORT}`);
    console.log(`Acesse: http://localhost:${PORT}`);
});