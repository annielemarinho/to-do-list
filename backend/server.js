const pool = require('./db.js')
const express = require("express")
const crypto = require("node:crypto")
const app = express()
const port = 3001
const todos = []
const allowedPriorities = ["low", "medium", "high"];
const allowedCategories = ["none", "studies", "work", "personal"];

app.use(express.json());

app.param('id', (req, res, next, id) => {
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidPattern.test(id)) {
        return res.status(400).json({ error: 'ID inválido' });
    }

    next()
})

app.get("/", function (req, res) {
    res.send("API de tarefas funcionando");
})

app.get("/todos", async function (req, res) {
    try {
        const resultado = await pool.query('SELECT * FROM todos')
        res.json(resultado.rows)
    }
    catch (erro) {
        console.error('Erro ao buscar tarefas:', erro)
        res.status(500).json({ error: 'Erro ao buscar tarefas' })
    }
});

app.post("/todos", async function (req, res) {
    const text = req.body?.text;
    const priority = req.body?.priority;
    const category = req.body?.category;
    const deadline = req.body?.deadline;

    if (priority !== undefined && !allowedPriorities.includes(priority)) {
        return res.status(400).json({
            error: 'A prioridade deve ser low, medium ou high'
        })
    }

    if (category !== undefined && !allowedCategories.includes(category)) {
        return res.status(400).json({
            error: 'A categoria deve ser none, studies, work ou personal'
        })
    }

    if (deadline !== undefined && deadline !== null && typeof deadline !== "string") {
        return res.status(400).json({
            error: 'O prazo deve ser um texto'
        })
    }

    if (deadline !== undefined && deadline !== null) {
        const deadlinePattern = /^\d{4}-\d{2}-\d{2}$/;
        if (!deadlinePattern.test(deadline)) {
            return res.status(400).json({
                error: 'O prazo deve estar no formato AAAA-MM-DD'
            })
        }
        const deadlineDate = new Date(deadline + "T00:00:00.000Z");
        const [year, month, day] = deadline.split("-").map(Number);
        if (deadlineDate.getUTCFullYear() !== year || deadlineDate.getUTCMonth() !== month - 1 || deadlineDate.getUTCDate() !== day) {
            return res.status(400).json({
                error: 'Data inválida'
            })
        }
    }

    if (typeof text !== "string") {
        return res.status(400).json({
            error: 'O título deve ser um texto'
        })
    }
    const trimmedText = text.trim();
    if (!trimmedText) {
        return res.status(400).json({
            error: 'O título não pode estar vazio'
        })
    }

    try {
        const resultado = await pool.query(
            'INSERT INTO todos (text, priority, category, deadline) VALUES ($1, $2, $3, $4) RETURNING *',
            [trimmedText, priority ?? "medium", category ?? "none", deadline ?? null]
        )
        res.status(201).json(resultado.rows[0]);
    }
    catch (erro) {
        console.error('Erro ao criar tarefas:', erro)
        res.status(500).json({ error: 'Erro ao salvar tarefa no banco' })
    }
});

app.get("/todos/:id", async function (req, res) {
    try {
        const id = req.params.id;
        const resultado = await pool.query('SELECT * FROM todos WHERE id = $1', [id])
        if (resultado.rows.length === 0) {
            return res.status(404).json({
                error: 'Tarefa não encontrada'
            })
        }
        res.json(resultado.rows[0]);
    }
    catch (erro) {
        console.error('Erro ao buscar tarefa:', erro)
        res.status(500).json({ error: 'Erro ao buscar tarefa no banco' })
    }

});

app.delete("/todos/:id", async function (req, res) {
    try {
        const id = req.params.id;
        const resultado = await pool.query('DELETE FROM todos WHERE id = $1 RETURNING *', [id])
        if (resultado.rows.length === 0) {
            return res.status(404).json({
                error: 'Tarefa não encontrada'
            })
        }
        res.status(204).send();
    }
    catch (erro) {
        console.error('Erro ao deletar tarefa:', erro)
        res.status(500).json({ error: 'Erro ao deletar tarefa no banco' })
    }
});

app.patch("/todos/:id", async function (req, res) {
    try {
        const id = req.params.id;
        const resultado = await pool.query('SELECT * FROM todos WHERE id = $1', [id]);

        if (resultado.rows.length === 0) {
            return res.status(404).json({
                error: 'Tarefa não encontrada'
            });
        }

        const priority = req.body?.priority;
        const category = req.body?.category;
        const deadline = req.body?.deadline;

        if (priority !== undefined) {
            if (!allowedPriorities.includes(priority)) {
                return res.status(400).json({
                    error: "A prioridade deve ser low, medium ou high",
                });
            }
        }

        if (category !== undefined && !allowedCategories.includes(category)) {
            return res.status(400).json({
                error: 'A categoria deve ser none, studies, work ou personal'
            })
        }

        if (deadline !== undefined && deadline !== null && typeof deadline !== "string") {
            return res.status(400).json({
                error: 'O prazo deve ser um texto'
            })
        }

        if (deadline !== undefined && deadline !== null) {
            const deadlinePattern = /^\d{4}-\d{2}-\d{2}$/;
            if (!deadlinePattern.test(deadline)) {
                return res.status(400).json({
                    error: 'O prazo deve estar no formato AAAA-MM-DD'
                })
            }
            const deadlineDate = new Date(deadline + "T00:00:00.000Z");
            const [year, month, day] = deadline.split("-").map(Number);
            if (deadlineDate.getUTCFullYear() !== year || deadlineDate.getUTCMonth() !== month - 1 || deadlineDate.getUTCDate() !== day) {
                return res.status(400).json({
                    error: 'Data inválida'
                })
            }
        }
        const text = req.body?.text;
        const done = req.body?.done;
        if (done !== undefined && typeof done !== "boolean") {
            return res.status(400).json({
                error: 'O status deve ser um valor booleano'
            })
        }
        let trimmedText = ""
        if (text !== undefined) {
            if (typeof text !== "string") {
                return res.status(400).json({
                    error: 'O título deve ser um texto'
                })
            }
            trimmedText = text.trim();
            if (!trimmedText) {
                return res.status(400).json({
                    error: 'O título não pode estar vazio'
                })
            }
        }
        const camposAtualizar = []
        const valores = []

        if (priority !== undefined) {
            camposAtualizar.push(`priority = $${valores.length + 1}`);
            valores.push(priority);
        }

        if (category !== undefined) {
            camposAtualizar.push(`category = $${valores.length + 1}`);
            valores.push(category);
        }

        if (deadline !== undefined) {
            camposAtualizar.push(`deadline = $${valores.length + 1}`);
            valores.push(deadline);
        }

        if (text !== undefined) {
            camposAtualizar.push(`text = $${valores.length + 1}`);
            valores.push(trimmedText);
        }

        if (done !== undefined) {
            camposAtualizar.push(`done = $${valores.length + 1}`);
            valores.push(done);
        }

        if (camposAtualizar.length === 0) {
            return res.status(400).json({
                error: 'Nenhum campo foi informado para atualização'
            });
        }

        valores.push(id)

        const camposSQL = camposAtualizar.join(", ")

        const resultadoAtualizado = await pool.query(
            `UPDATE todos SET ${camposSQL} WHERE id = $${valores.length} RETURNING *`,
            valores
        );

        res.json(resultadoAtualizado.rows[0]);

    }
    catch (erro) {
        console.error('Erro ao atualizar tarefa:', erro);
        res.status(500).json({ error: 'Erro ao atualizar tarefa no banco' });
    }
});

app.listen(port, () => {
    console.log("Servidor rodando na porta 3001");
})