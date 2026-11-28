# Despliegue en zara

Corre en el Docker del servidor, como n8n, administrado desde Portainer, y
sale a internet en https://zara.tail8f32cc.ts.net/truco/ por Tailscale Funnel.

1. Imagen y Funnel: `sudo deploy/desplegar.sh`
2. Primera vez, en Portainer (https://zara.tail8f32cc.ts.net:9443):
   Stacks → Add stack → nombre `truco` → Web editor con este contenido → Deploy.

```yaml
services:
  truco:
    image: truco:latest
    container_name: truco
    restart: unless-stopped
    ports:
      - "127.0.0.1:2568:2567"
```

Para actualizar: `sudo deploy/desplegar.sh` y en Portainer, stack `truco` →
Update the stack.
