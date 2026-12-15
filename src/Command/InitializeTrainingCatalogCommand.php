<?php

declare(strict_types=1);

namespace App\Command;

use App\DataFixtures\ExerciseLoadLoader;
use App\DataFixtures\TrainingCatalogLoader;
use App\Entity\Exercises;
use App\Repository\TrainingWorkspaceRepository;
use Doctrine\ORM\EntityManagerInterface;
use RuntimeException;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;

#[AsCommand(name: 'app:initialize-training-catalog', description: 'Populate an empty database with the shipped training catalogue.')]
final class InitializeTrainingCatalogCommand extends Command
{
    public function __construct(
        private readonly EntityManagerInterface $manager,
        private readonly TrainingCatalogLoader $catalog,
        private readonly ExerciseLoadLoader $exerciseLoads,
        private readonly TrainingWorkspaceRepository $workspace,
    ) {
        parent::__construct();
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $initialized = $this->manager->wrapInTransaction(function (): bool {
            if ($this->manager->getRepository(Exercises::class)->count([]) > 0) {
                return false;
            }

            $this->catalog->load($this->manager);
            $this->exerciseLoads->load($this->manager);
            if ($this->workspace->starters() === []) {
                throw new RuntimeException('The shipped training catalogue contains no published starters.');
            }

            return true;
        });

        $output->writeln($initialized ? 'Training catalogue initialized.' : 'Training catalogue already populated.');

        return Command::SUCCESS;
    }
}
