from tools.sharp_frame_remap import clip_remap


def test_soft_in_betweens_map_to_a_sharp_neighbour() -> None:
    # sharp, soft, sharp, soft, sharp: the soft frames take the frame before them
    assert clip_remap([10.0, 5.0, 10.0, 5.0, 10.0]) == [0, 0, 2, 2, 4]


def test_a_soft_first_frame_takes_the_next_frame() -> None:
    assert clip_remap([5.0, 10.0, 10.0]) == [1, 1, 2]


def test_evenly_sharp_clips_are_unchanged() -> None:
    assert clip_remap([10.0, 9.0, 10.5, 9.5]) == [0, 1, 2, 3]
    assert clip_remap([7.0]) == [0]
