pipeline {
  agent any
  environment { IMAGE = 'YOUR_DOCKERHUB_USERNAME/pawvision'; TAG = "${BUILD_NUMBER}" }
  stages {
    stage('Checkout') { steps { checkout scm } }
    stage('Test') { steps { sh 'npm install'; sh 'npm run check'; sh 'npm test' } }
    stage('Build') { steps { sh 'docker build -t $IMAGE:$TAG .' } }
    stage('Publish') {
      steps {
        withCredentials([usernamePassword(credentialsId:'dockerhub-creds',usernameVariable:'DOCKER_USER',passwordVariable:'DOCKER_PASS')]) {
          sh 'echo "$DOCKER_PASS" | docker login -u "$DOCKER_USER" --password-stdin'
          sh 'docker push $IMAGE:$TAG'
        }
      }
    }
    stage('Deploy') {
      steps {
        withCredentials([file(credentialsId:'kubeconfig',variable:'KUBECONFIG_FILE')]) {
          sh 'KUBECONFIG=$KUBECONFIG_FILE kubectl -n pawvision set image deployment/pawvision pawvision=$IMAGE:$TAG'
          sh 'KUBECONFIG=$KUBECONFIG_FILE kubectl -n pawvision rollout status deployment/pawvision'
        }
      }
    }
  }
}
