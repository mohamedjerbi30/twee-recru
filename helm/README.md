# Helm Chart - TWEE RECRU (`hr-platform`)

Ce dossier contient le Helm Chart qui package tous les microservices de l'application (`auth-service`, `core-service`, `ai-agent-service`, `front`, `gateway`, `redis`) et permet de les deployer sur n'importe quel environnement (`dev`, `kind`, `prod`) avec gestion des versions et rollback.

## Installer ou mettre a jour l'application
```powershell
# Deploiement standard (2 copies par microservice)
helm upgrade --install hr-platform ./helm/hr-platform -n hr-platform --create-namespace

# Avec le profil dev (1 copie)
helm upgrade --install hr-platform ./helm/hr-platform -n hr-platform -f ./helm/hr-platform/values-dev.yaml

# Avec le profil prod (3 copies + ServiceMonitor Prometheus)
helm upgrade --install hr-platform ./helm/hr-platform -n hr-platform -f ./helm/hr-platform/values-prod.yaml --set global.imageTag=sha-XXXX
```

## Deployer avec Dapr
Dapr est desactive par defaut. Pour l'activer :
```powershell
# 1. Control plane Dapr (une seule fois par cluster)
helm repo add dapr https://dapr.github.io/helm-charts/
helm repo update
helm upgrade --install dapr dapr/dapr --version 1.19.3 -n dapr-system --create-namespace --wait

# 2. Application avec les sidecars Dapr
helm upgrade --install hr-platform ./helm/hr-platform -n hr-platform --create-namespace -f ./helm/hr-platform/values-dapr.yaml
```

| Brique Dapr | Utilisation |
|---|---|
| Invocation de service | Core appelle l'IA (`/ai/analyze-cv`) via son sidecar, en mTLS |
| Resilience | Timeout de 60 s, 3 retries exponentiels et circuit breaker vers l'IA |
| Pub/Sub (Redis Streams) | L'IA publie `interview.completed`, Core s'y abonne |
| State store (Redis) | Liens d'entretien a usage unique, partages entre les replicas de l'IA |
| Controle d'acces | Seul Core peut appeler l'IA, et uniquement `POST /ai/analyze-cv` |
| Traces | Zipkin : `kubectl port-forward svc/zipkin 9411:9411 -n hr-platform` puis http://localhost:9411 |

- Le WebSocket `/ai/interview` passe toujours par la gateway : l'invocation Dapr ne gere pas les WebSockets.
- Un evenement invalide part dans le topic `interview.completed.dead`. Un evenement livre deux fois n'est traite qu'une fois.
- Les ressources Dapr sont des hooks Helm : `helm uninstall` ne les supprime pas. Les retirer avec
  `kubectl delete component,subscription.dapr.io,resiliency,configuration.dapr.io --all -n hr-platform`.

**Demo de decouplage** : arreter Core (`kubectl scale deploy/core-service --replicas=0 -n hr-platform`), terminer un entretien, puis relancer Core (`--replicas=2`). Le rapport arrive au redemarrage.

## Metriques pour l'autoscaling (HPA) sur kind
```powershell
helm repo add metrics-server https://kubernetes-sigs.github.io/metrics-server/
helm upgrade --install metrics-server metrics-server/metrics-server -n kube-system --set "args={--kubelet-insecure-tls}"
```

## Installer Prometheus + Grafana avec Helm (`kube-prometheus-stack`)
```powershell
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm upgrade --install monitoring prometheus-community/kube-prometheus-stack `
  -n monitoring --create-namespace `
  --set grafana.adminPassword=admin `
  --set alertmanager.enabled=false `
  --set prometheus.prometheusSpec.serviceMonitorSelectorNilUsesHelmValues=false `
  --set prometheus.prometheusSpec.podMonitorSelectorNilUsesHelmValues=false
```

Activer ensuite le scraping automatique des metriques de l'application :
```powershell
helm upgrade hr-platform ./helm/hr-platform -n hr-platform --reuse-values --set monitoring.serviceMonitor.enabled=true
```

Cette option ajoute aussi les metriques des sidecars Dapr et le tableau de bord Grafana `TWEE RECRU - Microservices et Dapr`.

## Historique et Rollback (retour arriere en 1 commande)
```powershell
helm list -A
helm history hr-platform -n hr-platform
helm rollback hr-platform 1 -n hr-platform
```
