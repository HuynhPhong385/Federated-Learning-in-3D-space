import numpy as np
import torch
from torch.utils.data import DataLoader, Subset
from torchvision import datasets, transforms


def load_raw_dataset(dataset_name: str = "mnist", data_dir: str = "./data"):
    dataset_name = dataset_name.lower()
    if dataset_name == "mnist":
        transform = transforms.Compose([
            transforms.ToTensor(),
            transforms.Normalize((0.1307,), (0.3081,))
        ])
        trainset = datasets.MNIST(data_dir, train=True, download=True, transform=transform)
    elif dataset_name == "cifar10":
        transform = transforms.Compose([
            transforms.ToTensor(),
            transforms.Normalize((0.4914, 0.4822, 0.4465), (0.2470, 0.2435, 0.2616))
        ])
        trainset = datasets.CIFAR10(data_dir, train=True, download=True, transform=transform)
    else:
        raise ValueError(f"Chưa hỗ trợ dataset: {dataset_name}. Hãy chọn 'mnist' hoặc 'cifar10'.")
    return trainset


def partition_indices(
        
    targets: np.ndarray,
    num_clients: int,
    partition_type: str = "iid",
    alpha: float = 0.5,
    seed: int = 42,
) -> list[list[int]]:
    rng = np.random.default_rng(seed)
    num_samples = len(targets)
    num_classes = len(np.unique(targets))
    if num_clients == 1:
        return [rng.permutation(num_samples).tolist()]

    if partition_type.lower() == "iid":
        all_indices = rng.permutation(num_samples)
        splits = np.array_split(all_indices, num_clients)
        return [split.tolist() for split in splits]

    if partition_type.lower() == "non-iid":
        min_size = 0
        min_require_size = 10  
        idx_batch: list[list[int]] = []

        while min_size < min_require_size:
            idx_batch = [[] for _ in range(num_clients)]
            for k in range(num_classes):
                idx_k = np.where(targets == k)[0]
                rng.shuffle(idx_k)
                proportions = rng.dirichlet(np.repeat(alpha, num_clients))
                proportions = np.array([
                    p * (len(idx_j) < num_samples / num_clients)
                    for p, idx_j in zip(proportions, idx_batch)
                ])
                if proportions.sum() == 0:
                    proportions = np.ones(num_clients)
                proportions = proportions / proportions.sum()
                split_points = (np.cumsum(proportions) * len(idx_k)).astype(int)[:-1]
                idx_batch = [
                    idx_j + idx.tolist()
                    for idx_j, idx in zip(idx_batch, np.split(idx_k, split_points))
                ]
            min_size = min(len(idx_j) for idx_j in idx_batch)

        for j in range(num_clients):
            rng.shuffle(idx_batch[j])
        return idx_batch

    raise ValueError("partition_type phải là 'iid' hoặc 'non-iid'.")


class FederatedDatasetPipeline:

    def __init__(
        self,
        dataset_name: str = "mnist",
        num_clients: int = 10,
        partition_type: str = "non-iid",
        alpha: float = 0.5,
        batch_size: int = 32,
        val_ratio: float = 0.2,
        seed: int = 42,
    ):
        self.dataset_name = dataset_name.lower()
        self.num_clients = num_clients
        self.partition_type = partition_type.lower()
        self.alpha = alpha
        self.batch_size = batch_size
        self.val_ratio = val_ratio

        self.raw_dataset = load_raw_dataset(self.dataset_name)
        raw_targets = self.raw_dataset.targets
        self.targets = (
            raw_targets.detach().cpu().numpy()
            if isinstance(raw_targets, torch.Tensor)
            else np.asarray(raw_targets)
        )
        self.num_classes = len(np.unique(self.targets))
        self.client_indices = partition_indices(
            self.targets, num_clients, partition_type, alpha, seed
        )

    def get_client_dataloaders(self, client_id: int) -> tuple[DataLoader, DataLoader]:
        """Trả về cặp (trainloader, valloader) cho một client_id cụ thể."""
        if not 0 <= client_id < self.num_clients:
            raise IndexError(f"client_id {client_id} nằm ngoài phạm vi [0, {self.num_clients - 1}]")

        indices = self.client_indices[client_id]
        split_idx = max(1, int(len(indices) * (1 - self.val_ratio)))
        train_idx, val_idx = indices[:split_idx], indices[split_idx:]

        trainloader = DataLoader(Subset(self.raw_dataset, train_idx), batch_size=self.batch_size, shuffle=True)
        valloader = DataLoader(Subset(self.raw_dataset, val_idx), batch_size=self.batch_size, shuffle=False)
        return trainloader, valloader

    def get_distribution_summary(self) -> dict[int, dict[int, int]]:
        summary = {}
        for cid, indices in enumerate(self.client_indices):
            client_labels = self.targets[indices]
            counts = {int(cls): int(np.sum(client_labels == cls)) for cls in range(self.num_classes)}
            summary[cid] = counts
        return summary