import { Hono } from 'hono'
import { authMiddleware } from '../middlewares/auth.middleware'
import {
  listTasks, createTask, updateTask, updateTaskStatus, deleteTask,
} from '../controllers/tasks.controller'
import type { Env } from '../types'
import type { AuthVariables } from '../middlewares/auth.middleware'

const taskRoutes = new Hono<{ Bindings: Env; Variables: AuthVariables }>()

taskRoutes.use('*', authMiddleware)

taskRoutes.get('/',            listTasks)
taskRoutes.post('/',           createTask)
taskRoutes.put('/:id',         updateTask)
taskRoutes.patch('/:id/status', updateTaskStatus)
taskRoutes.delete('/:id',      deleteTask)

export default taskRoutes
