"""Bridge between fl_app (Flower Message API) and fl_core (PyTorch + MNIST/CIFAR-10)."""

from __future__ import annotations

import torch
import torch.nn as nn

from fl_core.dataset import FederatedDatasetPipeline, load_raw_dataset
from fl_core.model import SimpleCNN

_PIPELINES: dict[tuple, FederatedDatasetPipeline] = {}


def get_device() -> torch.device:
    return torch.device("cuda" if torch.cuda.is_available() else "cpu")


def ensure_dataset_ready(dataset_name: str = "mnist", data_dir: str = "./data") -> None:
    """Download dataset once on ServerApp before simulation workers start."""
    load_raw_dataset(dataset_name=dataset_name, data_dir=data_dir)


def create_model(dataset_name: str = "mnist", num_classes: int = 10) -> SimpleCNN:
    return SimpleCNN(dataset_name=dataset_name, num_classes=num_classes)


def load_data(
    partition_id: int,
    num_partitions: int,
    *,
    dataset_name: str = "mnist",
    partition_type: str = "non-iid",
    alpha: float = 0.3,
    batch_size: int = 32,
    seed: int = 42,
):
    key = (
        dataset_name.lower(),
        int(num_partitions),
        partition_type.lower(),
        float(alpha),
        int(batch_size),
        int(seed),
    )
    if key not in _PIPELINES:
        _PIPELINES[key] = FederatedDatasetPipeline(
            dataset_name=dataset_name,
            num_clients=int(num_partitions),
            partition_type=partition_type,
            alpha=alpha,
            batch_size=batch_size,
            seed=seed,
        )
    return _PIPELINES[key].get_client_dataloaders(int(partition_id))


def train_model(
    net: nn.Module,
    trainloader,
    *,
    epochs: int,
    lr: float,
    device: torch.device,
) -> tuple[float, float, int]:
    """Train locally and return (avg_loss, accuracy_0_to_1, num_examples)."""
    net.to(device)
    optimizer = torch.optim.SGD(net.parameters(), lr=lr, momentum=0.9)
    criterion = nn.CrossEntropyLoss()
    net.train()

    total_loss, correct, total_samples = 0.0, 0, 0
    for _ in range(epochs):
        for images, labels in trainloader:
            images, labels = images.to(device), labels.to(device)
            optimizer.zero_grad()
            outputs = net(images)
            loss = criterion(outputs, labels)
            loss.backward()
            optimizer.step()
            total_loss += loss.item() * labels.size(0)
            correct += (outputs.argmax(1) == labels).sum().item()
            total_samples += labels.size(0)

    denom = max(1, total_samples)
    return float(total_loss / denom), float(correct / denom), int(len(trainloader.dataset))


def evaluate_model(
    net: nn.Module,
    valloader,
    *,
    device: torch.device,
) -> tuple[float, float, int]:
    """Evaluate locally and return (avg_loss, accuracy_0_to_1, num_examples)."""
    net.to(device)
    criterion = nn.CrossEntropyLoss()
    net.eval()

    total_loss, correct, total_samples = 0.0, 0, 0
    with torch.no_grad():
        for images, labels in valloader:
            images, labels = images.to(device), labels.to(device)
            outputs = net(images)
            total_loss += criterion(outputs, labels).item() * labels.size(0)
            correct += (outputs.argmax(1) == labels).sum().item()
            total_samples += labels.size(0)

    denom = max(1, total_samples)
    return float(total_loss / denom), float(correct / denom), int(len(valloader.dataset))