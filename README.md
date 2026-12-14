# PawVision — Cats vs Dogs DevOps Practical

A domain-specific image-classification web app and DevOps lab project. It includes Kubernetes Deployment/Service, resource requests and limits, scaling and rolling updates, Job/CronJob, ConfigMap/Secret, Helm, GitHub Actions CI/CD, Docker Compose with MongoDB, and Prometheus/Alertmanager/Grafana.

## Application behaviour
Upload a JPG, PNG or WEBP image. TensorFlow.js MobileNet v2 runs in the browser and displays Cat, Dog or Other, confidence and its closest model class. Result metadata is stored in MongoDB when connected. The browser downloads TensorFlow.js and MobileNet from jsDelivr, so browser internet access is required. This is a pretrained general image model mapped to the cat/dog task, not a custom-trained model.

## Requirements
Node.js 20+, npm, Docker + Compose. For Kubernetes: kubectl and a cluster (Docker Desktop Kubernetes or kind). For Helm: Helm 3. GitHub Actions needs a GitHub repository, Docker Hub account and cluster credentials.

## 1. Local run
```bash
npm install
npm run check
npm test
npm start
```
Open http://localhost:3000.

## 2. Docker Compose (Node + MongoDB)
```bash
docker compose up --build -d
docker compose ps
docker compose logs -f app
```
Open http://localhost:3000. Test: `curl http://localhost:3000/health`.
Stop: `docker compose down`. Remove persisted DB too: `docker compose down -v`.

## 3. Kubernetes
Build image:
```bash
docker build -t pawvision:1.0.0 .
```
For kind, load the local image (change cluster name if needed):
```bash
kind load docker-image pawvision:1.0.0 --name kind
```
Apply:
```bash
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/configmap.yaml
kubectl apply -f k8s/secret.yaml
kubectl apply -f k8s/deployment.yaml
kubectl apply -f k8s/service.yaml
```
Verify:
```bash
kubectl get pods -n pawvision
kubectl get deployments -n pawvision
kubectl get services -n pawvision
```
Scale 2 to 4:
```bash
kubectl scale deployment/pawvision --replicas=4 -n pawvision
kubectl get pods -n pawvision
kubectl get deployments -n pawvision
```
Build and roll out a new image:
```bash
docker build -t pawvision:1.0.1 .
kind load docker-image pawvision:1.0.1 --name kind
kubectl set image deployment/pawvision pawvision=pawvision:1.0.1 -n pawvision
kubectl rollout status deployment/pawvision -n pawvision
kubectl rollout history deployment/pawvision -n pawvision
```
Access with `kubectl port-forward -n pawvision svc/pawvision 8080:80`, then open http://localhost:8080. A NodePort is also configured at 30080; for kind it requires a cluster created with host port mapping.

## 4. Job, CronJob, ConfigMap and Secret
```bash
kubectl apply -f k8s/job.yaml
kubectl apply -f k8s/cronjob.yaml
kubectl get jobs -n pawvision
kubectl get cronjobs -n pawvision
kubectl logs job/pawvision-one-time-check -n pawvision
```
Run the scheduled task now for evidence:
```bash
kubectl create job pawvision-cleanup-manual --from=cronjob/pawvision-history-cleanup -n pawvision
kubectl get jobs -n pawvision
kubectl logs job/pawvision-cleanup-manual -n pawvision
```
Inspect non-sensitive configuration without exposing Secret values:
```bash
kubectl describe configmap pawvision-config -n pawvision
kubectl describe secret pawvision-secret -n pawvision
```
The Secret contains sample-only values. Replace them in real use; do not commit real credentials.

## 5. Helm
Use a fresh namespace or remove the raw-manifest Deployment/Service first to avoid Helm ownership conflicts.
```bash
helm lint helm/pawvision
helm install pawvision helm/pawvision -n pawvision --create-namespace
helm list -n pawvision
helm status pawvision -n pawvision
helm upgrade pawvision helm/pawvision -n pawvision --set config.bannerMessage="Updated classifier workspace"
helm history pawvision -n pawvision
helm get values pawvision -n pawvision
```

## 6. Git + Pull Request
Create an empty GitHub repository, then:
```bash
git init
git add .
git commit -m "Initial PawVision DevOps project"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/pawvision-devops.git
git push -u origin main
git switch -c feature/classifier-ui
# Make a UI/code change, then:
git add .
git commit -m "Improve classifier interface"
git push -u origin feature/classifier-ui
```
Open a Pull Request from `feature/classifier-ui` into `main` on GitHub and merge it.

## 7. GitHub Actions CI/CD
Workflow: `.github/workflows/ci-cd.yml`. In GitHub repository Settings → Secrets and variables → Actions add:
- `DOCKERHUB_USERNAME`
- `DOCKERHUB_TOKEN` (Docker Hub access token)
- `KUBE_CONFIG_B64` (base64-encoded kubeconfig for a cluster reachable from the GitHub runner)

macOS kubeconfig encoding:
```bash
base64 < ~/.kube/config | tr -d '\n'
```
Linux:
```bash
base64 -w 0 ~/.kube/config
```
The workflow tests and builds on pull requests and pushes; it publishes and deploys on pushes to main. A local Docker Desktop/kind cluster is normally not reachable from GitHub-hosted runners. For actual deployment, use a securely reachable cluster or a self-hosted runner inside its network. Protect secrets and restrict deployment permissions.

## 8. Prometheus, Alertmanager and Grafana
Start monitoring stack:
```bash
cd monitoring
docker compose -f docker-compose.monitoring.yml up -d
```
Open Prometheus http://localhost:9090, Alertmanager http://localhost:9093, Grafana http://localhost:3001 (demo login admin/admin; change password).
The supplied Prometheus target is Kubernetes service DNS `pawvision.pawvision.svc.cluster.local:80`, so Prometheus must run inside the cluster network for that target. If using monitoring Compose on your laptop, change target in `prometheus/prometheus.yml` to `host.docker.internal:3000` (Docker Desktop) and ensure app is running locally. Dashboard panels cover process CPU, memory, app availability and HTTP request rate. App metrics are exposed at `/api/metrics`.
Alertmanager's demo receiver is UI-only. Add email or webhook receiver credentials to deliver external notifications.

Simulate an outage:
```bash
kubectl scale deployment/pawvision --replicas=0 -n pawvision
```
Wait for the alert's `for: 1m` duration, then inspect Prometheus → Alerts and Alertmanager. Restore:
```bash
kubectl scale deployment/pawvision --replicas=2 -n pawvision
kubectl rollout status deployment/pawvision -n pawvision
```
Prometheus must be able to scrape the target for the `up == 0` alert to evaluate.

## Submission evidence checklist
Capture real screenshots from your own environment: (1) classifier result in browser, (2) `kubectl get pods` and deployments, (3) scale to four, (4) rollout status, (5) Jobs/CronJobs, (6) `helm list` and `helm history`, (7) successful GitHub Actions run, (8) Docker Hub image tag, (9) `docker compose ps`, (10) Prometheus alert and Grafana dashboard. Do not submit fabricated command output or screenshots.

## Troubleshooting
- `ImagePullBackOff`: check image name/tag and load/push the image into the cluster.
- `CrashLoopBackOff`: `kubectl logs deployment/pawvision -n pawvision` and `kubectl describe pod`.
- Service access trouble: use port-forward command above.
- Mongo history not persisting in Kubernetes: manifests expect a MongoDB service named `pawvision-mongo`; deploy MongoDB separately or configure MONGO_URI to your database. The classifier still works without MongoDB.
- Model not loading: check browser internet access and browser console; TensorFlow.js/MobileNet use jsDelivr.
