<?php

declare(strict_types=1);

namespace App\Command;

use App\Entity\Users;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

use function fgets;
use function filter_var;
use function is_string;
use function rtrim;
use function strlen;

use const FILTER_VALIDATE_EMAIL;
use const STDIN;

#[AsCommand(name: 'app:provision-admin', description: 'Create the initial admin using a password supplied on stdin.')]
final class ProvisionAdminCommand extends Command
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly UserPasswordHasherInterface $passwordHasher,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addArgument('email', InputArgument::REQUIRED);
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $email = $input->getArgument('email');
        $password = rtrim((string) fgets(STDIN), "\r\n");
        if (! is_string($email) || ! filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 20) {
            $output->writeln('<error>Provide a valid email and a password of at least 20 characters.</error>');

            return Command::INVALID;
        }

        if ($this->entityManager->getRepository(Users::class)->findOneBy(['email' => $email]) !== null) {
            $output->writeln('The account already exists.');

            return Command::SUCCESS;
        }

        $user = (new Users())
            ->setEmail($email)
            ->setLogin($email)
            ->setFirstName('Admin')
            ->setLastName('Trainingsmanager')
            ->setRoles(['ROLE_ADMIN']);
        $user->setPassword($this->passwordHasher->hashPassword($user, $password));
        $this->entityManager->persist($user);
        $this->entityManager->flush();
        $output->writeln('Administrator created.');

        return Command::SUCCESS;
    }
}
