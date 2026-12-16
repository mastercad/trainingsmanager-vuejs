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
use Symfony\Component\Console\Input\InputOption;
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

    protected function configure(): void
    {
        $this->addOption('device-measurements-only', null, InputOption::VALUE_NONE, 'Seed measurement definitions for the available device options.');
        $this->addOption('exercise-additions-only', null, InputOption::VALUE_NONE, 'Import the supplementary exercises and their catalogue links.');
        $this->addOption('prescriptions-only', null, InputOption::VALUE_NONE, 'Seed missing exercise prescriptions without synchronizing other catalogue data.');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        if ($input->getOption('device-measurements-only')) {
            $count = $this->manager->wrapInTransaction(fn (): int => $this->catalog->loadDeviceMeasurements());
            $output->writeln('Device measurement definitions initialized: ' . $count);

            return Command::SUCCESS;
        }

        if ($input->getOption('exercise-additions-only')) {
            $this->manager->wrapInTransaction(fn () => $this->catalog->loadExerciseAdditions($this->manager));
            $output->writeln('Supplementary exercises loaded.');

            return Command::SUCCESS;
        }

        if ($input->getOption('prescriptions-only')) {
            $count = $this->manager->wrapInTransaction(fn (): int => $this->catalog->loadPrescriptions());
            $output->writeln('Exercises with newly initialized prescriptions: ' . $count);

            return Command::SUCCESS;
        }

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
