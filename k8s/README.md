# Deploiement Kubernetes (kind - 1 Master + 2 Workers)

## Architecture du cluster
- **1 Master (`pfa2-control-plane`)** : gere le cluster et expose les ports `9080` (Gateway) et `3100` (Frontend).
- **2 Workers (`pfa2-worker`, `pfa2-worker2`)** : executent les microservices.
- **Haute disponibilite (2 copies)** : chaque microservice (`auth-service`, `core-service`, `ai-agent-service`, `front`, `gateway`) tourne avec `replicas: 2` et une regle `podAntiAffinity` qui repartit les 2 copies sur les 2 Workers differents.

## Demarrage local avec `kind`

1. **Creer le cluster (1 Master + 2 Workers) :**
   ```powershell
   kind create cluster --config k8s/kind/kind-config.yaml
   kubectl get nodes
   ```

2. **Construire / charger les images locales dans `kind` :**
   ```powershell
   kind load docker-image ghcr.io/mohamed-hedi-khomssi/pfa2-auth-service:latest --name pfa2
   kind load docker-image ghcr.io/mohamed-hedi-khomssi/pfa2-core-service:latest --name pfa2
   kind load docker-image ghcr.io/mohamed-hedi-khomssi/pfa2-ai-agent-service:latest --name pfa2
   kind load docker-image ghcr.io/mohamed-hedi-khomssi/pfa2-front:latest --name pfa2
   kind load docker-image ghcr.io/mohamed-hedi-khomssi/pfa2-gateway:latest --name pfa2
   kind load docker-image public.ecr.aws/docker/library/redis:7-alpine --name pfa2
   ```

3. **Creer le Namespace et les Secrets (ne jamais commiter les secrets) :**
   ```powershell
   kubectl apply -f k8s/00-namespace.yaml
   kubectl create secret generic hr-secrets --from-env-file=.env -n hr-platform
   ```

4. **Deployer toute l'application :**
   ```powershell
   kubectl apply -f k8s/
   kubectl get pods -n hr-platform -o wide
   ```

## Acces a l'application
- **Frontend** : http://localhost:3100
- **API Gateway** : http://localhost:9080/health

## Tester l'auto-reparation (Self-Healing)
Supprimez un Pod au hasard et observez Kubernetes le recreer instantanement pendant que la 2e copie continue de repondre :
```powershell
kubectl delete pod -l app=core-service -n hr-platform --wait=false
kubectl get pods -n hr-platform -w
```

## Supprimer le cluster
```powershell
kind delete cluster --name pfa2
```
