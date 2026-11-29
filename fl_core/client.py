from collections import OrderedDict
import torch
import torch.nn as nn
from flwr.client import ClientApp, NumPyClient
from flwr.common import Context

from dataset import FederatedDatasetPipeline
from model import SimpleCNN


def get_weights(net: nn.Module) -> list:
    return [val.cpu().numpy() for _, val in net.state_dict().items()]


def set_weights(net: nn.Module, parameters: list) -> None:
    params_dict = zip(net.state_dict().keys(), parameters)
    state_dict = OrderedDict({k: torch.tensor(v) for k, v in params_dict})
    net.load_state_dict(state_dict, strict=True)


class FlowerNodeClient(NumPyClient):

    def __init__(self, client_id: int, net: nn.Module, trainloader, valloader, device: torch.device):
        self.client_id = client_id
        self.net = net.to(device)
        self.trainloader = trainloader
        self.valloader = valloader
        self.device = device

    def get_parameters(self, config):
        return get_weights(self.net)

    def fit(self, parameters, config):
        set_weights(self.net, parameters)
        epochs = int(config.get("local_epochs", 1))
        lr = float(config.get("lr", 0.01))

        optimizer = torch.optim.SGD(self.net.parameters(), lr=lr, momentum=0.9)
        criterion = nn.CrossEntropyLoss()
        self.net.train()

        total_loss, total_samples = 0.0, 0
        for _ in range(epochs):
            for images, labels in self.trainloader:
                images, labels = images.to(self.device), labels.to(self.device)
                optimizer.zero_grad()
                outputs = self.net(images)
                loss = criterion(outputs, labels)
                loss.backward()
                optimizer.step()
                total_loss += loss.item() * labels.size(0)
                total_samples += labels.size(0)

        avg_loss = total_loss / max(1, total_samples)
        metrics = {"client_id": self.client_id, "train_loss": float(avg_loss)}
        return get_weights(self.net), len(self.trainloader.dataset), metrics

    def evaluate(self, parameters, config):
        set_weights(self.net, parameters)
        criterion = nn.CrossEntropyLoss()
        self.net.eval()

        total_loss, correct, total_samples = 0.0, 0, 0
        with torch.no_grad():
            for images, labels in self.valloader:
                images, labels = images.to(self.device), labels.to(self.device)
                outputs = self.net(images)
                total_loss += criterion(outputs, labels).item() * labels.size(0)
                correct += (outputs.argmax(1) == labels).sum().item()
                total_samples += labels.size(0)

        avg_loss = total_loss / max(1, total_samples)
        accuracy = correct / max(1, total_samples)
        metrics = {"client_id": self.client_id, "val_accuracy": float(accuracy)}
        return float(avg_loss), total_samples, metrics


def create_client_app(pipeline: FederatedDatasetPipeline) -> ClientApp:
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    def client_fn(context: Context):
        client_id = int(context.node_config["partition-id"])
        trainloader, valloader = pipeline.get_client_dataloaders(client_id)
        net = SimpleCNN(dataset_name=pipeline.dataset_name, num_classes=pipeline.num_classes)
        return FlowerNodeClient(client_id, net, trainloader, valloader, device).to_client()

    return ClientApp(client_fn=client_fn)