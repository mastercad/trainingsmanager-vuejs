<?php

declare(strict_types=1);

namespace App\Command;

use App\DataFixtures\TrainingCatalogLoader;
use App\Repository\TrainingWorkspaceRepository;
use Doctrine\ORM\EntityManagerInterface;
use RuntimeException;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;

#[AsCommand(name: 'app:initialize-training-catalog', description: 'Synchronize the database with the shipped training catalogue.')]
final class InitializeTrainingCatalogCommand extends Command
{
    public function __construct(
        private readonly EntityManagerInterface $manager,
        private readonly TrainingCatalogLoader $catalog,
        private readonly TrainingWorkspaceRepository $workspace,
    ) {
        parent::__construct();
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $this->manager->wrapInTransaction(function (): void {
            $this->catalog->load($this->manager);
            if ($this->workspace->starters() === []) {
                throw new RuntimeException('The shipped training catalogue contains no published starters.');
            }
        });

        $output->writeln('Training catalogue synchronized.');

        return Command::SUCCESS;
    }
}
