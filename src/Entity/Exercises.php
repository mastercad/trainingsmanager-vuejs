<?php

declare(strict_types=1);

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\Put;
use ApiPlatform\OpenApi\Model\Operation;
use ApiPlatform\OpenApi\Model\Parameter;
use ApiPlatform\OpenApi\Model\RequestBody;
use App\Controller\ExerciseImageController;
use App\Controller\ExerciseImageDeleteController;
use App\Controller\ExerciseImageUploadController;
use App\State\MediaRecordProcessor;
use ArrayObject;
use DateTime;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Annotation\Groups;
use Symfony\Component\Validator\Constraints as Assert;
use Symfony\Component\Validator\Context\ExecutionContextInterface;

use function in_array;
use function is_array;
use function is_int;
use function is_string;
use function mb_strlen;
use function preg_match;
use function trim;

/**
 * Exercises
 */
#[ApiResource(
    normalizationContext: ['groups' => ['read']],
    denormalizationContext: ['groups' => ['write']],
    operations: [
        new Get(
            uriTemplate: '/exercises/{id}/images',
            requirements: ['id' => '\d+'],
            controller: ExerciseImageController::class,
            read: false,
            openapi: new Operation(parameters: [
                new Parameter(name: 'id', in: 'path', description: 'id of exercise', required: true, schema: ['type' => 'integer']),
            ]),
        ),
        new Get(),
        new GetCollection(),
        new Post(processor: MediaRecordProcessor::class),
        new Post(
            uriTemplate: '/exercises/images',
            controller: ExerciseImageUploadController::class,
            deserialize: false,
            openapi: new Operation(requestBody: new RequestBody(
                description: 'File upload to an existing resource (exercise)',
                content: new ArrayObject([
                    'multipart/form-data' => [
                        'schema' => [
                            'type' => 'object',
                            'properties' => ['file' => ['type' => 'string', 'format' => 'binary']],
                        ],
                    ],
                ]),
                required: true,
            )),
        ),
        new Patch(processor: MediaRecordProcessor::class),
        new Put(processor: MediaRecordProcessor::class),
        new Delete(
            uriTemplate: '/exercises/{id}/image/{fileName}',
            deserialize: false,
            requirements: [
                'id' => '\d+',
                'fileName' => '[a-zA-Z0-9=]+',
            ],
            controller: ExerciseImageDeleteController::class,
            read: false,
            openapi: new Operation(parameters: [
                new Parameter(name: 'id', in: 'path', description: 'id of exercise', required: true, schema: ['type' => 'integer']),
                new Parameter(name: 'fileName', in: 'path', description: 'fileName of image', required: true, schema: ['type' => 'string']),
            ])
        ),
        new Delete()
    ],
)]
#[ORM\Table(name: 'exercises')]
#[ORM\Index(name: 'IDX_exercise_creator', columns: ['creator'])]
#[ORM\Index(name: 'IDX_exercise_id', columns: ['id'])]
#[ORM\Index(name: 'IDX_exercise_updater', columns: ['updater'])]
#[ORM\Index(name: 'IDX_EXERCISE_EASIER_VARIANT', columns: ['easier_variant_id'])]
#[ORM\Index(name: 'FK_EXERCISE_MOVEMENT', columns: ['movement_pattern'])]
#[ORM\UniqueConstraint(name: 'UN_exercise_name', columns: ['name'])]
#[ORM\UniqueConstraint(name: 'UN_exercise_seo_link', columns: ['seo_link'])]
#[ORM\Entity]
#[ORM\HasLifecycleCallbacks]
class Exercises
{
    #[ORM\Column(name: 'id', type: 'integer', nullable: false, options: ['unsigned' => true])]
    #[ORM\Id]
    #[ORM\GeneratedValue(strategy: 'IDENTITY')]
    #[Groups(['read', 'write'])]
    private int $id;

    #[ORM\Column(name: 'name', type: 'string', length: 250, nullable: false)]
    #[Assert\NotBlank]
    #[Groups(['read', 'write'])]
    private string $name;

    #[ORM\Column(name: 'seo_link', type: 'string', length: 250, nullable: false)]
    #[Groups(['read', 'write'])]
    private string $seoLink = '';

    #[ORM\Column(name: 'description', type: 'text', length: 65535, nullable: false)]
    #[Groups(['read', 'write'])]
    private string $description;

    #[ORM\Column(name: 'special_features', type: 'text', length: 65535, nullable: false, options: ['comment' => 'Besonderheiten'])]
    #[Groups(['read', 'write'])]
    private string $specialFeatures;

    #[ORM\Column(name: 'movement_pattern', length: 32, nullable: true)]
    #[Groups(['read', 'write'])]
    #[Assert\Regex(pattern: '/^[a-z0-9-]{1,32}$/D')]
    private string|null $movementPattern = null;

    #[ORM\Column(name: 'catalog_selectable', options: ['default' => false])]
    #[Groups(['read', 'write'])]
    private bool $catalogSelectable = false;

    #[ORM\Column(name: 'setup_position', length: 12, nullable: true)]
    #[Groups(['read', 'write'])]
    #[Assert\Choice(choices: ['standing', 'floor', 'seated', 'bench', 'supported', 'flexible'])]
    private string|null $setupPosition = null;

    #[ORM\Column(name: 'target_per_side', options: ['default' => false])]
    #[Groups(['read', 'write'])]
    private bool $targetPerSide = false;

    /** @var array<string, array<string, int|string|null>>|null */
    #[ORM\Column(type: 'json', nullable: true)]
    #[Groups(['read', 'write'])]
    private array|null $prescriptions = null;

    /** @return array<string, array<string, int|string|null>>|null */
    public function getPrescriptions(): array|null
    {
        return $this->prescriptions;
    }

    /** @param array<string, array<string, int|string|null>>|null $prescriptions */
    public function setPrescriptions(array|null $prescriptions): self
    {
        $this->prescriptions = $prescriptions;

        return $this;
    }

    #[ORM\Column(name: 'beginner_goal', length: 16, nullable: true)]
    #[Groups(['read', 'write'])]
    #[Assert\Choice(choices: ['strength', 'endurance', 'mobility'])]
    private string|null $beginnerGoal = null;

    #[ORM\ManyToOne(targetEntity: self::class)]
    #[ORM\JoinColumn(name: 'easier_variant_id', nullable: true, onDelete: 'SET NULL')]
    #[ApiProperty(readableLink: false, writableLink: false)]
    #[Groups(['read', 'write'])]
    private self|null $easierVariant = null;

    #[ORM\Column(name: 'preview_picture_path', type: 'string', length: 250, nullable: false)]
    #[Groups(['read', 'write'])]
    private string $previewPicturePath;

    #[ORM\ManyToOne(targetEntity: 'Users')]
    #[ORM\JoinColumn(name: 'creator', nullable: false, referencedColumnName: 'id')]
    #[Groups(['read'])]
    private Users|null $creator = null;

    #[ORM\Column(name: 'created', type: 'datetime', nullable: false, options: ['default' => 'CURRENT_TIMESTAMP'])]
    #[Groups(['read'])]
    private DateTime $created;

    #[ORM\ManyToOne(targetEntity: Users::class)]
    #[ORM\JoinColumn(name: 'updater', referencedColumnName: 'id', nullable: true)]
    #[Groups(['read'])]
    private Users $updater;

    #[ORM\Column(name: 'updated', type: 'datetime', nullable: true)]
    #[Groups(['read'])]
    private DateTime|null $updated = null;

    /** @var Collection|ExerciseOption[] */
    #[ORM\OneToMany(targetEntity: ExerciseXExerciseOption::class, mappedBy: 'exercise', cascade: ['ALL'], orphanRemoval: true)]
    #[Groups(['read', 'write'])]
    private Collection $exerciseXExerciseOptions;

    /** @var Collection|DeviceOption[] */
    #[ORM\OneToMany(targetEntity: ExerciseXDeviceOption::class, mappedBy: 'exercise', cascade: ['ALL'], orphanRemoval: true)]
    #[Groups(['read', 'write'])]
    private Collection $exerciseXDeviceOptions;

    /** @var ArrayCollection|Device[] */
    #[ORM\OneToMany(targetEntity: ExerciseXDevice::class, mappedBy: 'exercise', cascade: ['ALL'], orphanRemoval: true)]
    #[Groups(['read', 'write'])]
    private Collection $exerciseXDevices;

    /** @var ArrayCollection|ExerciseType[] */
    #[ORM\OneToMany(targetEntity: ExerciseXExerciseType::class, mappedBy: 'exercise', cascade: ['ALL'], orphanRemoval: true)]
    #[Groups(['read', 'write'])]
    private Collection $exerciseXExerciseType;

    public function __construct()
    {
        $this->exerciseXDeviceOptions = new ArrayCollection();
        $this->exerciseXExerciseOptions = new ArrayCollection();
        $this->exerciseXDevices = new ArrayCollection();
        $this->exerciseXExerciseType = new ArrayCollection();
    }

    public function __toString(): string
    {
        return $this->name;
    }

    /**
     * Get the value of id
     */
    public function getId(): int
    {
        return $this->id;
    }

    /**
     * Set the value of id
     */
    public function setId(int $id): self
    {
        $this->id = $id;

        return $this;
    }

    /**
     * Get the value of name
     */
    public function getName(): string
    {
        return $this->name;
    }

    /**
     * Set the value of name
     */
    public function setName(string $name): self
    {
        $this->name = $name;

        return $this;
    }

    /**
     * Get the value of seoLink
     */
    public function getSeoLink(): string
    {
        return $this->seoLink;
    }

    /**
     * Set the value of seoLink
     */
    public function setSeoLink(string $seoLink): self
    {
        $this->seoLink = $seoLink;

        return $this;
    }

    /**
     * Get the value of description
     */
    public function getDescription(): string
    {
        return $this->description;
    }

    /**
     * Set the value of description
     */
    public function setDescription(string $description): self
    {
        $this->description = $description;

        return $this;
    }

    /**
     * Get the value of specialFeatures
     */
    public function getSpecialFeatures(): string
    {
        return $this->specialFeatures;
    }

    /**
     * Set the value of specialFeatures
     */
    public function setSpecialFeatures(string $specialFeatures): self
    {
        $this->specialFeatures = $specialFeatures;

        return $this;
    }

    public function getSetupPosition(): string|null
    {
        return $this->setupPosition;
    }

    public function setSetupPosition(string|null $position): self
    {
        $this->setupPosition = $position;

        return $this;
    }

    public function isTargetPerSide(): bool
    {
        return $this->targetPerSide;
    }

    public function setTargetPerSide(bool $targetPerSide): self
    {
        $this->targetPerSide = $targetPerSide;

        return $this;
    }

    public function getBeginnerGoal(): string|null
    {
        return $this->beginnerGoal;
    }

    public function setBeginnerGoal(string|null $goal): self
    {
        $this->beginnerGoal = $goal;

        return $this;
    }

    public function isCatalogSelectable(): bool
    {
        return $this->catalogSelectable;
    }

    public function setCatalogSelectable(bool $catalogSelectable): self
    {
        $this->catalogSelectable = $catalogSelectable;

        return $this;
    }

    public function getEasierVariant(): self|null
    {
        return $this->easierVariant;
    }

    public function setEasierVariant(self|null $easierVariant): self
    {
        $this->easierVariant = $easierVariant;

        return $this;
    }

    #[Assert\Callback]
    public function validatePrescriptions(ExecutionContextInterface $context): void
    {
        $limits = [
            'sets' => [1, 30],
            'reps' => [1, 1000],
            'rest' => [0, 3600],
            'duration' => [1, 86400],
            'minimumDuration' => [1, 86400],
            'lift' => [0, 120],
            'hold' => [0, 120],
            'lower' => [0, 120],
        ];
        foreach ($this->prescriptions ?? [] as $goal => $preset) {
            if (
                ! is_string($goal) || preg_match('/^[a-z][a-z0-9-]{0,31}$/D', $goal) !== 1 || ! is_array($preset)
                || ! is_string($preset['label'] ?? null) || trim($preset['label']) === '' || mb_strlen($preset['label']) > 80
                || ! isset($preset['sets'], $preset['rest']) || (isset($preset['duration']) === isset($preset['reps']))
            ) {
                $context->buildViolation('Ergänze die Bezeichnung, Sätze, Pause und entweder Dauer oder Wiederholungen.')->atPath('prescriptions')->addViolation();

                continue;
            }

            foreach ($limits as $field => [$min, $max]) {
                if (! isset($preset[$field]) || (is_int($preset[$field]) && $preset[$field] >= $min && $preset[$field] <= $max)) {
                    continue;
                }

                $context->buildViolation('Die Zeit oder Anzahl liegt außerhalb des gültigen Bereichs.')->atPath('prescriptions')->addViolation();
            }

            if (! isset($preset['minimumDuration']) || ! ($preset['minimumDuration'] > ($preset['duration'] ?? 0))) {
                continue;
            }

            $context->buildViolation('Die Untergrenze darf die geplante Dauer nicht überschreiten.')->atPath('prescriptions')->addViolation();
        }
    }

    #[Assert\Callback]
    public function validateCataloguePublication(ExecutionContextInterface $context): void
    {
        if (! $this->catalogSelectable) {
            return;
        }

        if (trim($this->description ?? '') === '') {
            $context->buildViolation('Ergänze die Anleitung.')->atPath('description')->addViolation();
        }

        if (trim($this->previewPicturePath ?? '') === '') {
            $context->buildViolation('Wähle ein Vorschaubild.')->atPath('previewPicturePath')->addViolation();
        }

        if ($this->exerciseXExerciseType->isEmpty()) {
            $context->buildViolation('Wähle eine Trainingsform.')->atPath('exerciseXExerciseType')->addViolation();
        }

        if (
            ! $this->exerciseXDevices->isEmpty() || $this->exerciseXExerciseType->exists(
                static fn (mixed $index, ExerciseXExerciseType $link): bool => in_array($link->getExerciseType()->getName(), ['Eigengewicht', 'Calisthenics'], true),
            )
        ) {
            return;
        }

        $context->buildViolation('Wähle ein Gerät oder ordne Eigengewicht als Trainingsform zu.')->atPath('exerciseXDevices')->addViolation();
    }

    public function getMovementPattern(): string|null
    {
        return $this->movementPattern;
    }

    public function setMovementPattern(string|null $movementPattern): self
    {
        $this->movementPattern = $movementPattern;

        return $this;
    }

    /**
     * Get the value of previewPicturePath
     */
    public function getPreviewPicturePath(): string
    {
        return $this->previewPicturePath;
    }

    /**
     * Set the value of previewPicturePath
     */
    public function setPreviewPicturePath(string $previewPicturePath): self
    {
        $this->previewPicturePath = $previewPicturePath;

        return $this;
    }

    /**
     * Get the value of created
     */
    public function getCreated(): DateTime
    {
        return $this->created;
    }

    /**
     * Set the value of created
     */
    public function setCreated(DateTime $created): self
    {
        $this->created = $created;

        return $this;
    }

    /**
     * Get the value of updated
     */
    public function getUpdated(): DateTime|null
    {
        return $this->updated;
    }

    /**
     * Set the value of updated
     */
    public function setUpdated(DateTime|null $updated): self
    {
        $this->updated = $updated;

        return $this;
    }

    /**
     * Get the value of creator
     */
    public function getCreator(): Users|null
    {
        return $this->creator;
    }

    /**
     * Set the value of creator
     */
    public function setCreator(Users $creator): self
    {
        $this->creator = $creator;

        return $this;
    }

    /**
     * Get the value of updater
     */
    public function getUpdater(): Users
    {
        return $this->updater;
    }

    /**
     * Set the value of updater
     */
    public function setUpdater(Users|null $updater): self
    {
        $this->updater = $updater;

        return $this;
    }

    /** @return ExerciseXExerciseOption[] */
    public function getExerciseXExerciseOptions(): Collection
    {
        return $this->exerciseXExerciseOptions;
    }

    /** @return ExerciseXDeviceOption[] */
    public function getExerciseXDeviceOptions(): Collection
    {
        return $this->exerciseXDeviceOptions;
    }

    /** @return ExerciseXDevice[] */
    public function getExerciseXDevices(): Collection
    {
        return $this->exerciseXDevices;
    }

    /** @return ExerciseXExerciseType[] */
    public function getExerciseXExerciseType(): Collection
    {
        return $this->exerciseXExerciseType;
    }

    public function addExerciseXDeviceOption(ExerciseXDeviceOption $exerciseXDeviceOption): void
    {
        if ($this->exerciseXDeviceOptions->contains($exerciseXDeviceOption)) {
            return;
        }

        $this->exerciseXDeviceOptions->add($exerciseXDeviceOption);
        $exerciseXDeviceOption->setExercise($this);
    }

    public function removeExerciseXDeviceOption(ExerciseXDeviceOption $exerciseXDeviceOption): void
    {
        if (! $this->exerciseXDeviceOptions->contains($exerciseXDeviceOption)) {
            return;
        }

        $this->exerciseXDeviceOptions->removeElement($exerciseXDeviceOption);
        $exerciseXDeviceOption->setExercise(null);
    }

    public function addExerciseXExerciseOption(ExerciseXExerciseOption $exerciseXExerciseOption): void
    {
        if ($this->exerciseXExerciseOptions->contains($exerciseXExerciseOption)) {
            return;
        }

        $this->exerciseXExerciseOptions->add($exerciseXExerciseOption);
        $exerciseXExerciseOption->setExercise($this);
    }

    public function removeExerciseXExerciseOption(ExerciseXExerciseOption $exerciseXExerciseOption): void
    {
        if (! $this->exerciseXExerciseOptions->contains($exerciseXExerciseOption)) {
            return;
        }

        $this->exerciseXExerciseOptions->removeElement($exerciseXExerciseOption);
        $exerciseXExerciseOption->setExercise(null);
    }

    public function addExerciseXExerciseType(ExerciseXExerciseType $exerciseXExerciseType): void
    {
        if ($this->exerciseXExerciseType->contains($exerciseXExerciseType)) {
            return;
        }

        $this->exerciseXExerciseType->add($exerciseXExerciseType);
        $exerciseXExerciseType->setExercise($this);
    }

    public function removeExerciseXExerciseType(ExerciseXExerciseType $exerciseXExerciseType): void
    {
        if (! $this->exerciseXExerciseType->contains($exerciseXExerciseType)) {
            return;
        }

        $this->exerciseXExerciseType->removeElement($exerciseXExerciseType);
        $exerciseXExerciseType->setExercise(null);
    }

    public function addExerciseXDevice(ExerciseXDevice $exerciseXDevice): void
    {
        if ($this->exerciseXDevices->contains($exerciseXDevice)) {
            return;
        }

        $this->exerciseXDevices->add($exerciseXDevice);
        $exerciseXDevice->setExercise($this);
    }

    public function removeExerciseXDevice(ExerciseXDevice $exerciseXDevice): void
    {
        if (! $this->exerciseXDevices->contains($exerciseXDevice)) {
            return;
        }

        $this->exerciseXDevices->removeElement($exerciseXDevice);
        $exerciseXDevice->setExercise(null);
    }
}
