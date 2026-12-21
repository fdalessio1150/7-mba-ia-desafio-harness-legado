import { app } from './http/app'
import { httpConfig } from './config/http'

const port = httpConfig.port

app.listen(port, () => {
  console.log(`API rodando na porta ${port}`)
})
